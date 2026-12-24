export type OwnerVisit=Readonly<{slot:number;start:number;at:number}>;
export function safeOwnerVisit(raw:unknown,count:number,now:number):OwnerVisit|undefined{
  if(!raw||typeof raw!=='object'||Object.keys(raw).length!==3)return;
  const {slot,start,at}=raw as OwnerVisit;
  if(Number.isSafeInteger(slot)&&slot>=0&&slot<count&&Number.isSafeInteger(start)&&start>=0&&
    Number.isSafeInteger(at)&&start<=at&&at<=now&&now-at<12000)return {slot,start,at};
}
export class OwnerVisits {
  enabled=true;
  private current?:{id:string;start:number;at:number};
  clear(){this.current=undefined;}
  record(id:string,at:number){
    if(!this.enabled||!id)return;
    const old=this.current;
    if(old&&(at<old.at||old.id!==id&&at-old.at<900))return;
    this.current={id,start:old?.id===id&&at-old.at<9000?old.start:at,at};
  }
  read(ids:readonly string[],now:number){
    if(!this.enabled||!this.current)return;
    const {id,start,at}=this.current;
    if(at+12000<=now){this.clear();return;}
    return safeOwnerVisit({slot:ids.indexOf(id),start,at},ids.length,now);
  }
}
