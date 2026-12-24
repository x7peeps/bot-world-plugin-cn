/** A dedicated publisher attests that this exact original is its own Bot's
 * public dialogue/report, not private messages, user input or a tool dump.
 * Check actual secrets/contacts/identifiers, not harmless technical vocabulary.
 * Never repair, mask, truncate or execute an accepted original. */
const controls=/[\p{Cc}\p{Cs}\p{Cf}\p{Co}\p{Zl}\p{Zp}]|<[^>]*>/u;
const contactOrPath=/(?:[a-z][a-z0-9+.-]*:\/\/)|(?:[\w.-]+\.)+(?:com|cn|net|org|io|dev|app|me|link|xyz)\b|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|(?:\/Users\/|\/home\/|\/tmp\/|[a-z]:\\Users\\)/iu;
// Ordinary dates/short counters are not personal identifiers. Actual long
// contact/account numbers, international patterns and marked handles are.
const contactNumbers=/(?<!\d)(?:\d[ ()+.-]*){11,19}(?!\d)|\+\d{1,3}[ ()-]*(?:\d[ ()-]*){7,14}|(?:手机号|电话|QQ|微信|wechat|weixin|wxid|mobile|phone)\s*[:=：]\s*[\p{L}\p{N}._-]{3,}/iu;
const credentials=/\b(?:authorization\s*[:=]|bearer\s+\S+|sk-[\w-]{8,}|gh[pousr]_[\w]{8,}|AKIA[A-Z0-9]{12,}|eyJ[\w-]{5,}\.[\w.-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|passwd|cookie|api[_ -]?key|app[_ -]?secret|client[_ -]?secret|secret|session[_ -]?id|(?:access[_ -]?|refresh[_ -]?)?token|key|credential|otp|pairing[_ -]?code|pin)\s*[:=：]|(?:密码|口令|验证码|配对码|密钥|凭据|手机号|身份证号|家庭住址|银行账号|비밀번호|인증\s*코드)\s*[:=：]|(?:密码|口令|验证码|配对码|密钥|凭据|手机号|身份证号)\s+[A-Za-z0-9_-]{3,}|(?:密码|口令|验证码|配对码|密钥|凭据|AppSecret|APIKey|Cookie)\s*(?:是|为|值为|如下|更新为|等于)\s*[:=：]?\s*\S+|\b(?:password|passwd|cookie|api[_ -]?key|app[_ -]?secret|client[_ -]?secret|secret|session[_ -]?id|(?:access[_ -]?|refresh[_ -]?)?token|credential|otp|pairing[_ -]?code|pin)\s+(?:is|equals?|set to)\s+\S+|(?:验证码|配对码|手机[号码])\s*\d{4,}|\b[A-Za-z0-9_-]{38,}\b/iu;
const privateOrigin=/\b(?:private\s+(?:chat|message|data|conversation)|direct\s+message|tool\s+(?:output|result)|system\s+prompt)\b|(?:私聊|私信|私人资料|工具(?:原始)?(?:输出|返回)|系统提示词|개인\s*정보)/iu;
function validateOriginal(raw:unknown,max:number,multiline:boolean):string|null{
 if(typeof raw!=='string'||!Number.isSafeInteger(max)||max<1||max>280||!raw.trim()||raw.length>max)return null;
 if(multiline&&raw.split(/\r?\n/).length>8)return null;
 const checked=multiline?raw.replace(/\r?\n/gu,' '):raw,n=checked.normalize('NFKC');
 if([checked,n].some(t=>controls.test(t)||contactOrPath.test(t)||contactNumbers.test(t)||credentials.test(t)||privateOrigin.test(t)))return null;
 // Detect split contact numbers/URLs too, without treating compacted ordinary
 // English sentences as one long credential.
 const compact=n.replace(/[\s·•]/gu,'');
 if(contactOrPath.test(compact)||contactNumbers.test(compact))return null;
 return raw;
}
export function approvedPublicText(raw:unknown,max:number):string|null{return max<=160?validateOriginal(raw,max,false):null;}
export function approvedDialogueText(raw:unknown):string|null{return validateOriginal(raw,280,true);}
export type PublicDialogue=Readonly<{source:'approved-bot-dialogue-v1';text:string}>;
export function readPublicDialogue(raw:unknown):PublicDialogue|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 const text=approvedDialogueText(r.text);
 return r.source==='approved-bot-dialogue-v1'&&Object.keys(r).length===2&&text!==null?{source:r.source,text}:null;
}
export function publicDialogueDuration(d:PublicDialogue){return Math.max(10,Math.min(d.text.length<=96?18:35,8+Math.ceil(Array.from(d.text).length/12)))*1000;}
