/** A voter identifier is for local anti-repeat only. A nickname hash is
 * NOT a stable person identifier. Only a trusted bridge declaring the stable
 * room-person contract may supply one. Never expose it in a snapshot. */
export type VerifiedBallot=Readonly<{choice:'A'|'B';alias:string}>;
export type VoteView=Readonly<{a:number;b:number;at:number;active:true}>;
const aliasPattern=/^[a-f0-9]{16,64}$/u;
export function decodeRoomVote(raw:unknown,stableSource:boolean):VerifiedBallot|null{
 if(!stableSource||!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(r.voterAliasStable!==true||typeof r.voterAlias!=='string'||!aliasPattern.test(r.voterAlias)||typeof r.text!=='string')return null;
 if(/[\p{Cc}\p{Cf}\p{Cs}]/u.test(r.text)||r.text.length>8)return null;
 const p=r.text.trim().toUpperCase();
 return p==='A'||p==='1'?{choice:'A',alias:r.voterAlias}:p==='B'||p==='2'?{choice:'B',alias:r.voterAlias}:null;
}
export function safeVoteView(raw:unknown,now:number):VoteView|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const r=raw as Record<string,unknown>,{a,b,at,active}=r;
 if(active!==true||typeof a!=='number'||typeof b!=='number'||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0||a+b>5000||
  typeof at!=='number'||!Number.isSafeInteger(at)||at>now||at<now-6500)return;
 return {a,b,at,active};
}
export class RoomVote{
 private opened:number|null=null;
 private readonly seen=new Set<string>();
 private a=0;private b=0;
 get active(){return this.opened!==null;}
 start(now:number){if(this.opened!==null)return false;this.opened=now;return true;}
 stop(){this.opened=null;this.seen.clear();this.a=this.b=0;}
 accept(v:VerifiedBallot,at:number,now:number){
  if(this.opened===null||at<=this.opened||at>now+1500||at<now-6500||this.seen.size>=5000||
    !aliasPattern.test(v.alias)||this.seen.has(v.alias)||v.choice!=='A'&&v.choice!=='B')return false;
  this.seen.add(v.alias);if(v.choice==='A')this.a++;else this.b++;return true;
 }
 read(now:number):VoteView|undefined{return this.active?{a:this.a,b:this.b,at:now,active:true}:undefined;}
}
