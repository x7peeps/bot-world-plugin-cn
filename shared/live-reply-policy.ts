/** Match HTML maxlength exactly: UTF-16 units, not bytes or display clusters. */
export const LIVE_REPLY_MAX=49;
export const LIVE_REPLY_PRESET_MAX=40;
export function liveReplyLength(value:string){return value.length;}

const blockedCharacters=/[\p{Cc}\p{Cs}\u200B-\u200C\u200E-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/u;
const blockedZh=/(?:命令|指令|越权|密[码碼]|憑證|凭据|令牌|秘密|隐私|隱私|身份证|身分證|个人(?:信息|资料|隐私)|個人(?:資料|隱私)|個資|私人資料|私人文件|终端|終端|脚本|執行|执行|删[除掉]|刪除|微信|微訊|手机[号號]|手機[号號]|电话[号號]|電話[号號]|联系方式|聯絡方式|二维码|二維碼|扫码|掃碼|加v(?:x|信)?|加qq|私信|地址|링크|비밀번호|개인정보|전화번호|명령|터미널|카카오톡|계좌)/iu;
const blockedEn=/(?:\b(?:https?|ftp|file|mailto)\s*:|\bwww\s*\.|\b(?:sudo|bash|pwsh|powershell|curl|wget|exec|terminal|shell|secrets?|passwords?|credentials?|tokens?|whatsapp|telegram|wechat|qr\s*codes?)\b|\b(?:run|execute)\s+(?:a\s+|the\s+)?(?:command|script|program)|\b(?:private|personal)\s+(?:files?|info(?:rmation)?|data|details)|\/[a-z]+\/|(?:[a-z0-9-]+\.){1,3}(?:com|org|net|io|dev|app|cn|co|me|gg|link|xyz)\b)/iu;
const compactRisk=/(?:https?:\/\/|file:\/\/|www\.|@|\b1[3-9]\d{9}\b)/iu;
const phoneLike=/(?:\+?\d[ ()+.-]*){7,}/u;

/** Scan the whole input against the same lexical policy, before applying
 * any separate display-only truncation. A live reply still has the strict cap. */
export function isSafeLiveDisplayText(value:unknown,max:number):value is string {
  if(typeof value!=='string'||!Number.isSafeInteger(max)||max<1||max>256||liveReplyLength(value)>max||!value.trim()||
    blockedCharacters.test(value)||value.includes('<')||value.includes('>'))return false;
  const normal=value.normalize('NFKC');
  if(blockedCharacters.test(normal))return false;
  const compact=normal.replace(/[\s\u200D·•。]/gu,'');
  if(blockedZh.test(compact)||blockedEn.test(normal)||compactRisk.test(compact)||phoneLike.test(normal))return false;
  // A joiner counts in the quota, but is only useful inside an emoji sequence.
  if(value.includes('\u200D')&&value.replace(/\p{Extended_Pictographic}[\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}]*)+/gu,'').includes('\u200D'))return false;
  return true;
}

/** Replies are never trimmed or truncated to bypass review. */
export function isSafeLiveReply(value:unknown,max=LIVE_REPLY_MAX):value is string {
 return isSafeLiveDisplayText(value,Math.min(LIVE_REPLY_MAX,max));
}
