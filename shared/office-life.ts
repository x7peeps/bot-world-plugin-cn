import {officeWorkItemOwners} from './office-breaks.ts';
import type {BotState, WorldEvent, WorldSnapshot} from '../src/types.ts';
import type {MotionDirector} from './motion.ts';
import type {OfficePoint} from './assets-catalog.ts';
import {createParty,isPartyIdle,type PartyKind,type PartyFrame,type OfficeParty} from './office-party.ts';
import {OWNER_DESK_FOOT,type OwnerDeskAction} from './owner-scene.ts';

export function matchesHost(bot:BotState,kind:'security'|'dispatch'){
  // Match incoming metadata in any language, independently of the active interface.
  const label=bot.name+' '+bot.specialty;
  if(kind==='security')return /安全|security|보안|안전 담당/i.test(label);
  return /小助理|私人助理|personal[ _-]assistant|비서|개인 도우미|개인 어시스턴트/i.test(label) ||
    /^(assistant|도우미|어시스턴트)$/i.test(bot.name.trim());
}

// Only a live explicit all-hands signal or the same handoff to distinct
// recipients starts a briefing. Never echo the subject into the scene.
export class OfficeLife {
  action:OwnerDeskAction='sit';
  party:OfficeParty|null=null;
  frame:PartyFrame|null=null;
  private batches=new Map<string,{at:number;targets:Set<string>}>();
  private clock=0;
  get active(){return !!this.party||this.action!=='sit';}
  start(kind:PartyKind,snapshot:WorldSnapshot,motion:MotionDirector,leaderId?:string,targetId?:string){
    if(!snapshot.runtime.connected)return false;
    const homes=new Map<string,OfficePoint>(),origins=new Map<string,OfficePoint>();
    for(const [id,d] of motion.layout.botDesks){
      const current=this.frame?.bots.get(id)??motion.actorPose('bot:'+id,[d.x,d.y]);
      origins.set(id,[current.footX,current.footY]);
      homes.set(id,[d.x,d.y]);
    }
    if(kind==='game'){
      const players=motion.officeVisits.filter(v=>v.kind==='arcade' && v.phase!=='inbound');
      if(players.length>1)return false;
      const player=players[0];
      if(player){
        if(targetId && targetId!==player.botId)return false;
        if(!isPartyIdle(snapshot.bots[player.botId],snapshot))return false;
        targetId=player.botId;
      }
    }
    const arcade=motion.layout.officeInteractions?.spots.arcade;
    const arcadeSeats=arcade?.hostFoot?{owner:arcade.hostFoot,guest:arcade.foot}:undefined;
    const party=createParty({kind,arcadeSeats,bots:Object.values(snapshot.bots),snapshot,origins,homes,floorObstacles:motion.layout.officeNavigation?.floorObstacles,
      owner:OWNER_DESK_FOOT,nowMs:this.clock,leaderId,targetId});
    if(!party)return false;
    if(this.party?.kind==='game'&&kind!=='game')motion.reserveStudioFacility();
    this.party=party;
    motion.excludeOfficeBreaks(party.ids);
    if(kind==='game')motion.reserveStudioFacility('arcade');
    this.frame=party.sample(this.clock);
    return true;
  }
  finish(){this.party?.finish(this.clock);}
  reset(motion:MotionDirector){
    if(this.party?.kind==='game')motion.reserveStudioFacility();
    if(this.party)motion.excludeOfficeBreaks([]);
    this.party=null;
    this.frame=null;
    this.batches.clear();
    this.action='sit';
  }
  step(dt:number,snapshot:WorldSnapshot,motion:MotionDirector){
    this.clock+=dt*1000;
    this.syncWork(snapshot,motion,true);
  }
  syncWork(snapshot:WorldSnapshot,motion:MotionDirector,advance=false){
    const party=this.party;
    if(!party)return;
    if(!snapshot.runtime.connected){this.reset(motion);return;}
    let changed=false;
    const blocked=officeWorkItemOwners(snapshot);
    for(const id of party.ids){
      if(isPartyIdle(snapshot.bots[id],snapshot,blocked))continue;
      party.removeBot(id);
      changed=true;
      if(id===party.leaderId || party.kind==='game' || party.kind==='talk')this.finish();
    }
    if(changed){
      if(!party.ids.length)this.finish();
      motion.excludeOfficeBreaks(party.ids);
    }
    if(advance||changed)this.frame=party.sample(this.clock);
    if(!this.frame){
      if(party.kind==='game')motion.reserveStudioFacility();
      this.party=null;
      motion.excludeOfficeBreaks([]);
    }
  }
  observe(events:WorldEvent[],snapshot:WorldSnapshot,motion:MotionDirector,now:number){
    for(const [key,b] of this.batches)if(now-b.at>12000)this.batches.delete(key);
    if(this.party||!snapshot.runtime.connected)return;
    for(const event of events){
      const actor=event.kind==='Escalation'?event.actor:'from' in event?event.from:null;
      if(actor?.kind!=='Bot')continue;
      const bot=snapshot.bots[actor.botId];
      if(!bot)continue;
      const security=matchesHost(bot,'security');
      const subject=(event.kind==='Escalation'?event.reason:'subject' in event?event.subject:'').trim();
      if(!subject||(!security&&!matchesHost(bot,'dispatch')))continue;
      let trigger=/全员(?:需知|须知|协助|知悉|注意|通知|分发|需协助)|@所有人|@everyone\b|\ball[- ]hands\b|\bteam[- ]wide (?:alert|notice|briefing)\b|@모두|@전체|(?:전원|전체|모두에게)\s*(?:공지|알림|협조|지원|전달)/i.test(subject);
      if(event.kind==='Handoff'&&event.to.kind==='Bot'&&event.to.botId!==bot.id){
        const key=JSON.stringify([bot.id,subject]);
        const b=this.batches.get(key)??{at:now,targets:new Set<string>()};
        b.targets.add(event.to.botId);
        if(this.batches.size>=64)this.batches.clear();
        this.batches.set(key,b);
        trigger ||= b.targets.size>=2;
      }
      if(trigger&&this.start(security?'security':'dispatch',snapshot,motion,bot.id)){
        this.batches.clear();
        return;
      }
    }
  }
}
