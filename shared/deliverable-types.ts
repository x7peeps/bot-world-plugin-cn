export type DeliverableKind = 'image' | 'video' | 'pdf' | 'markdown' | 'text' | 'info';
export interface DeliverableEntry {
  token:string;
  name:string;
  size:number;
  modifiedMs:number;
  kind:DeliverableKind;
  mime:string;
}
export interface DeliverableChunk {base64:string; offset:number; size:number; done:boolean;}
export interface DeliverablesApi {
  catalog:()=>Promise<string[]>;
  list:(botId:string)=>Promise<DeliverableEntry[]>;
  part:(botId:string,token:string,offset:number)=>Promise<DeliverableChunk|null>;
  valid:(botId:string,token:string)=>Promise<boolean>;
}
