import {
  captureVisualId,makeVisualRevision,safeVisualAck,VISUAL_SOURCE_ID,
  type CaptureVisualId,type CaptureVisualRevision,type CaptureVisualState
} from '../shared/live-visual-contract.ts';
type Flow='inactive'|'idle'|'preloading'|'ready'|'committing'|'applied'|'failed'|'denied'|'busy'|'not-ready'|'limited';
export type VisualAudit=Readonly<{at:number;source:string;asset:CaptureVisualId;digest:string;revision:number;
  operator:'source-owner-panel'|'capture-observer'|'timer';result:'proposed'|'ready'|'committed'|'applied'|'failed'|'expired'|'rolled-back'}>;
export type VisualStatus=Readonly<{phase:Flow;active:CaptureVisualRevision|null;candidate:CaptureVisualRevision|null;
  previous:CaptureVisualRevision|null;expiresAt:number|null;audit:readonly VisualAudit[]}>;
type Pending={revision:CaptureVisualRevision;action:'switch'|'rollback';ready:boolean;until:number};
const MAX_AUDIT=64, MAX_HOURLY=2,MAX_DAILY=8, HOUR=3_600_000, DAY=24*HOUR, PREPARE=30_000,APPLY=12_000;
function same(a:CaptureVisualRevision,b:CaptureVisualRevision){
  return a.id===b.id&&a.digest===b.digest&&a.revision===b.revision;
}
/** An acknowledgement may prove paint readiness or failure, but cannot grant,
 * select, confirm or roll back a visual revision. Those are private IPC only. */
export class CaptureVisualRevisions{
  private source='';
  private owner='';
  private rehearsal=false;
  private current=makeVisualRevision('base',0);
  private previous:CaptureVisualRevision|null=null;
  private pending:Pending|null=null;
  private settling:{until:number;previous:CaptureVisualRevision;older:CaptureVisualRevision|null;action:Pending['action']}|null=null;
  private serial=0;
  private audit:VisualAudit[]=[];
  private approved:number[]=[];
  private last:Flow='inactive';
  private rollbackAvailable=false;
  constructor(private readonly clock=Date.now){}
  begin(source:string,owner:string,rehearsal:boolean){
    const audit=this.audit;
    this.close();this.audit=audit;
    if(!VISUAL_SOURCE_ID.test(source)||!owner||owner.length>160||!rehearsal)return;
    this.source=source;this.owner=owner;this.rehearsal=true;this.last='idle';
  }
  close(){
    this.source='';this.owner='';this.rehearsal=false;this.current=makeVisualRevision('base',0);
    this.previous=null;this.pending=null;this.settling=null;this.serial=0;this.last='inactive';this.rollbackAvailable=false;
  }
  private allowed(owner:string){return !!this.source&&this.rehearsal&&!!owner&&owner===this.owner;}
  private note(rev:CaptureVisualRevision,operator:VisualAudit['operator'],result:VisualAudit['result']){
    this.audit.push({at:this.clock(),source:this.source,asset:rev.id,digest:rev.digest,revision:rev.revision,operator,result});
    if(this.audit.length>MAX_AUDIT)this.audit.shift();
  }
  private failure(active:CaptureVisualRevision,who:VisualAudit['operator'],result:'expired'|'failed'){
    this.note(active,who,result);
    if(this.settling){
      // A failed compositor must retain the last known-good visual. The
      // browser never hid it. The server resynchronizes to that same revision.
      this.current=this.settling.previous;this.previous=this.settling.older;
      this.settling=null;
    }
    this.pending=null;this.last='failed';
  }
  private expire(){
    const now=this.clock();
    if(this.pending&&now>=this.pending.until)this.failure(this.pending.revision,'timer','expired');
    else if(this.settling&&now>=this.settling.until)this.failure(this.current,'timer','expired');
  }
  private report(owner:string,override?:Flow):VisualStatus{
    if(!this.allowed(owner))return {phase:override??'inactive',active:null,candidate:null,previous:null,expiresAt:null,audit:[]};
    return {phase:override??this.last,active:this.current,candidate:this.pending?.revision??null,
      previous:this.rollbackAvailable?this.previous:null,expiresAt:this.pending?.until??this.settling?.until??null,
      audit:this.audit.filter(x=>x.source===this.source)};
  }
  suspend(){
    if(this.pending)this.failure(this.pending.revision,'source-owner-panel','failed');
    else if(this.settling)this.failure(this.current,'source-owner-panel','failed');
  }
  status(owner:string){this.expire();return this.report(owner);}
  projection():CaptureVisualState|null{
    this.expire();
    return this.source?{source:this.source,active:this.current,candidate:this.pending?.revision??null}:null;
  }
  propose(owner:string,input:unknown){
    this.expire();
    if(!this.allowed(owner)||!input||typeof input!=='object'||Array.isArray(input))return this.report(owner,'denied');
    const row=input as Record<string,unknown>;
    if(row.reviewed!==true||Object.keys(row).length!==2)return this.report(owner,'denied');
    if(this.pending||this.settling)return this.report(owner,'busy');
    const rollback=row.rollback===true;
    if(rollback&&(!this.rollbackAvailable||!this.previous))return this.report(owner,'denied');
    const id=rollback?this.previous?.id:row.id;
    if(!captureVisualId(id)||id===this.current.id||this.serial>=65535)return this.report(owner,'denied');
    const now=this.clock();
    this.approved=this.approved.filter(t=>t>now-DAY);
    if(!rollback&&(this.approved.length>=MAX_DAILY||this.approved.filter(t=>t>now-HOUR).length>=MAX_HOURLY))return this.report(owner,'limited');
    const revision=makeVisualRevision(id,++this.serial);
    this.pending={revision,action:rollback?'rollback':'switch',ready:false,until:now+PREPARE};
    this.last='preloading';this.note(revision,'source-owner-panel','proposed');return this.report(owner);
  }
  cancel(owner:string,revision:unknown){
    this.expire();
    if(!this.allowed(owner)||!this.pending||this.pending.revision.revision!==revision)return this.report(owner,'denied');
    this.failure(this.pending.revision,'source-owner-panel','failed');return this.report(owner);
  }
  commit(owner:string,revision:unknown){
    this.expire();
    if(!this.allowed(owner))return this.report(owner,'denied');
    const p=this.pending;
    if(!p||!p.ready||p.revision.revision!==revision)return this.report(owner,'not-ready');
    if(p.action==='switch')this.approved.push(this.clock());
    this.settling={previous:this.current,older:this.previous,until:this.clock()+APPLY,action:p.action};
    this.current=p.revision;this.pending=null;this.last='committing';this.note(this.current,'source-owner-panel','committed');
    return this.report(owner);
  }
  ack(input:unknown){
    this.expire();
    const a=safeVisualAck(input);
    if(!a||!this.source||a.source!==this.source)return false;
    const p=this.pending;
    if(p&&same(a,p.revision)){
      if(a.stage==='ready'){
        if(!p.ready){p.ready=true;this.last='ready';this.note(a,'capture-observer','ready');}
        return true;
      }
      if(a.stage==='failed'){this.failure(a,'capture-observer','failed');return true;}
    }
    if(this.settling&&same(a,this.current)){
      if(a.stage==='failed'){this.failure(a,'capture-observer','failed');return true;}
      if(a.stage==='applied'){
        this.last='applied';this.previous=this.settling.previous;
        this.rollbackAvailable=this.settling.action==='switch';
        this.note(a,'capture-observer',this.rollbackAvailable?'applied':'rolled-back');this.settling=null;return true;
      }
    }
    // Idempotent receipt retry for the currently applied revision only.
    return a.stage==='applied'&&this.last==='applied'&&same(a,this.current);
  }
}
