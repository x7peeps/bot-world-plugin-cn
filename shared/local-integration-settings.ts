/** Community installations never discover a bridge. Only localhost's literal
 * IPv4 address and the documented fixed API paths are admitted. */
export const COMPANION_SECRET='botWorld.companionAccess';
export const OWNER_VOICE_SECRET='botWorld.ownerVoiceAccess';
const ownToken=/^[A-Za-z0-9._~+/-]{24,250}={0,2}$/u;
const listener=/^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})(\/api\/botworld\/v1|\/nowplaying|\/usage|\/artifact-previews)?$/u;
export function safeCompanionSecret(raw:unknown):string|null{
  return typeof raw==='string'&&!/[\r\n]/u.test(raw)&&ownToken.test(raw)?raw:null;
}
function localPort(s:unknown,service:'companion'|'qq'|'usage'|'delivery'){
  if(typeof s!=='string'||s.length>70||/[\s\u0000-\u001f\u007f]/u.test(s))return null;
  const match=listener.exec(s);
  if(!match||Number(match[1])<1024||Number(match[1])>65535||Number(match[1])===18767)return null;
  if(service==='delivery'?match[2]!=='/artifact-previews':service==='usage'?match[2]!=='/usage':service==='qq'?match[2]!=='/nowplaying':match[2]!==undefined&&match[2]!=='/api/botworld/v1')return null;
  return match[1];
}
export function companionBase(raw:unknown){
  const port=localPort(raw,'companion');return port?'http://127.0.0.1:'+port+'/api/botworld/v1':null;
}
export function qqReadUrl(raw:unknown){
  const port=localPort(raw,'qq');return port?'http://127.0.0.1:'+port+'/nowplaying':null;
}
export type IntegrationSettings=Readonly<{companion:string|null;qq:string|null}>;
export function localIntegrationSettings(raw:unknown):IntegrationSettings{
  const o=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
  return {companion:o.localCompanionEnabled===true?companionBase(o.localCompanionUrl):null,
    qq:o.qqMusicBridgeEnabled===true?qqReadUrl(o.qqMusicBridgeUrl):null};
}

export function tokenUsageUrl(raw:unknown){
 const port=localPort(raw,'usage');return port?'http://127.0.0.1:'+port+'/usage':null;
}

export function deliveryPreviewUrl(raw:unknown){
 const port=localPort(raw,'delivery');return port?'http://127.0.0.1:'+port+'/artifact-previews':null;
}
