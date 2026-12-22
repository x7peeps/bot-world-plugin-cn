import {CompanionPreviewReader} from './live-companion-preview.ts';
import {CompanionManualWriter} from './live-companion-manual.ts';
import {readQqMusicBridge} from './qq-music-bridge.ts';
import {QqMusicMirror} from '../shared/qq-music.ts';
import {COMPANION_SECRET,localIntegrationSettings,safeCompanionSecret,type IntegrationSettings} from '../shared/local-integration-settings.ts';
import type {OrcaWorkerApi} from 'orca/worker';

type Host=Pick<OrcaWorkerApi,'host'|'secrets'|'grantedCapabilities'>;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
const noSecret=async()=>null;
export class ConfiguredLocalServices{
  private config:IntegrationSettings=localIntegrationSettings(null);
  private requests=new AbortController();
  private preview=new CompanionPreviewReader(null,noSecret);
  private manual=new CompanionManualWriter(null,noSecret);
  private qq=new QqMusicMirror();
  private qqMissingConfiguration=true;
  constructor(private readonly host:Host,private readonly transport:Fetch=fetch){}
  get companion(){return {preview:this.preview,manual:this.manual,signal:this.requests.signal};}
  music(){return this.qqMissingConfiguration?({state:'unconfigured'} as const):this.qq.snapshot();}
  configure(raw:unknown){
    const next=localIntegrationSettings(raw),old=this.config;this.config=next;
    const q=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
    this.qqMissingConfiguration=q?.qqMusicBridgeEnabled!==true||typeof q.qqMusicBridgeUrl!=='string'||!q.qqMusicBridgeUrl.trim();
    if(next.companion!==old.companion)this.resetCompanion();
    if(next.qq!==old.qq){
      this.qq.reset();
      const url=next.qq,transport=this.transport;
      this.qq=new QqMusicMirror(url?{name:'ax',read:signal=>readQqMusicBridge(url,signal,transport)}:null);
    }
  }
  resetCompanion(){
    const endpoint=this.config.companion;
    this.requests.abort();this.requests=new AbortController();this.manual.reset();
    const {signal}=this.requests;
    const ownAccess=!!endpoint&&!!this.host.grantedCapabilities?.includes('secrets:own')&&
      this.host.host?.has('secrets.protection')&&this.host.host?.has('secrets.get');
    const credential=ownAccess?async()=>{
      try{
        const storage=await this.host.host.call('secrets.protection',undefined,{signal});
        if(signal.aborted||storage.status!=='os-keyring')return null;
        const secret=await this.host.secrets.get(COMPANION_SECRET);
        return signal.aborted?null:safeCompanionSecret(secret);
      }catch{return null;}
    }:noSecret;
    this.preview=new CompanionPreviewReader(ownAccess?endpoint:null,credential,this.transport);
    this.manual=new CompanionManualWriter(ownAccess?endpoint:null,credential,this.transport);
  }
  dispose(){this.config=localIntegrationSettings(null);this.resetCompanion();this.qq.reset();this.qq=new QqMusicMirror();this.qqMissingConfiguration=true;}
}
