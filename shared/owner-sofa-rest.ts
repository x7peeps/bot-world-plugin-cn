import type {OfficeInteractions,OfficePoint} from './assets-catalog.ts';

export const OWNER_SOFA_SLOT=1 as const;
export type OwnerSofaSetting=Readonly<{version:1;resting:boolean;revision:number}>;
export const DEFAULT_OWNER_SOFA_SETTING:OwnerSofaSetting=Object.freeze({version:1,resting:false,revision:0});

export function readOwnerSofaSetting(v:unknown):OwnerSofaSetting{
  if(!v||typeof v!=='object'||Array.isArray(v))return DEFAULT_OWNER_SOFA_SETTING;
  const x=v as Record<string,unknown>;
  if(x.version!==1||typeof x.resting!=='boolean'||typeof x.revision!=='number'||!Number.isSafeInteger(x.revision)||
    x.revision<0||x.revision===0&&x.resting)return DEFAULT_OWNER_SOFA_SETTING;
  return {version:1,resting:x.resting,revision:x.revision};
}
/** The map contract reserves this authored host cushion; never take a side
 * bot's long-sleep position, even when the host is still walking toward it. */
export function ownerSofaFoot(g:OfficeInteractions):OfficePoint{
  return g.spots.sofa.hostFoot??[1164,718];
}
export function nextOwnerSofaSetting(current:OwnerSofaSetting,resting:boolean):OwnerSofaSetting{
  return current.resting===resting||current.revision>=Number.MAX_SAFE_INTEGER
    ?current:{version:1,resting,revision:current.revision+1};
}
/** One local preference, no timer or task data. Suppress snapshots older than
 * the latest menu action so a remote refresh cannot reverse an accepted choice. */
export class OwnerSofaPreference{
  private known=DEFAULT_OWNER_SOFA_SETTING;
  private pending:boolean|null=null;
  constructor(private readonly write:(value:boolean)=>Promise<unknown>){}
  get active(){return this.pending??this.known.resting;}
  get saving(){return this.pending!==null;}
  ingest(raw:unknown){
    const s=readOwnerSofaSetting(raw);
    if(s.revision>this.known.revision||s.revision===this.known.revision&&s.resting===this.known.resting)this.known=s;
  }
  async set(resting:boolean){
    if(this.pending!==null)return false;
    this.pending=resting;
    try{
      const ack=readOwnerSofaSetting(await this.write(resting));
      if(ack.revision!==0||!resting)this.ingest(ack);
      return this.known.resting===resting;
    }catch{return false;}
    finally{this.pending=null;}
  }
}
