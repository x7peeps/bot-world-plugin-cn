export const GUEST_CONTROL_COPY={
 'zh-CN':{
  enable:'本场展示公开昵称及弹幕',clear:'隐藏并清场',confirm:'访客 · 先确认本场互动',capacity:'本场访客人数上限',
  showHint:'仅在已确认互动的本场直播及独立采集中显示访客公开昵称和公开弹幕气泡。昵称缺失时显示访客序号，公开弹幕缺失时不显示气泡。插件不保存昵称、访客序号、弹幕或本场授权，下场默认关闭。',
  clearHint:'立即隐藏访客并清除本场昵称、访客序号及弹幕气泡。',saving:'处理中…',failed:'未生效，请重试'
 },
 en:{
  enable:'Show public nicknames and chat this stream',clear:'Hide and clear guests',confirm:'Guests · Confirm stream interactions first',capacity:'Guest limit for this stream',
  showHint:'Show public guest nicknames and public chat bubbles only in this confirmed stream and its separate capture. Missing names use room visitor numbers. No public message means no bubble. The plugin does not persist names, visitor numbers, messages or consent. Off next time.',
  clearHint:'Hide guests and clear nicknames, room visitor numbers and chat bubbles now.',saving:'Updating…',failed:'No change. Try again.'
 },
 ko:{
  enable:'이번 방송 공개 닉네임 및 채팅 표시',clear:'방문객 숨기고 비우기',confirm:'방문객 · 이번 방송 반응 먼저 확인',capacity:'이번 방송 최대 방문객 수',
  showHint:'반응을 확인한 이번 방송과 별도 캡처에서만 방문객 공개 닉네임과 공개 채팅 말풍선을 표시합니다. 닉네임이 없으면 방문객 번호를 표시하고 공개 채팅이 없으면 말풍선을 표시하지 않습니다. 플러그인은 닉네임, 방문객 번호, 채팅 및 동의를 저장하지 않습니다. 다음 방송에서는 꺼집니다.',
  clearHint:'방문객을 즉시 숨기고 닉네임, 방문객 번호 및 채팅 말풍선을 지웁니다.',saving:'처리 중…',failed:'변경 실패. 다시 시도하세요.'
 }
} as const;
