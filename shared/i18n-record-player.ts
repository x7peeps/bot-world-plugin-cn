export const RECORD_COPY={
  'zh-CN':{qq:'QQ 音乐',standby:'待机',mute:'静音',draft:'本地预览 · 未授权不可直播',demo:'试音预览 · 合成歌词',quiet:'暂无歌词'},
  en:{qq:'QQ Music',standby:'Standby',mute:'Muted',draft:'Private preview · Not licensed for broadcast',demo:'Rehearsal · Synthetic lyrics',quiet:'No timed lyrics'},
  ko:{qq:'QQ 음악',standby:'대기',mute:'음소거',draft:'로컬 미리보기 · 방송 사용 불가',demo:'예행연습 · 테스트 가사',quiet:'싱크 가사 없음'},
} as const;
export const RECORD_PREVIEW_COPY={
  'zh-CN':{title:'唱片机 · 本地预览',note:'候选曲目和少量同步歌词仅在这里预览，不会播放音频或出现在直播画面。QQ 音乐未连接。',empty:'没有可用的本地候选曲目。',close:'关闭',preview:'预览歌词',search:'搜索候选曲目',more:'显示更多'},
  en:{title:'Record player · Private preview',note:'Preview candidate titles and short timed lyrics. Audio stays off and this does not enter capture. QQ Music is disconnected.',empty:'No local candidate tracks are available.',close:'Close',preview:'Preview lyrics',search:'Find a candidate track',more:'Show more'},
  ko:{title:'턴테이블 · 로컬 미리보기',note:'후보 곡 제목과 일부 싱크 가사를 미리 봅니다. 음성은 나오지 않고 방송에 표시되지 않습니다. QQ Music은 연결되지 않았습니다.',empty:'로컬 후보 곡이 없습니다.',close:'닫기',preview:'가사 미리보기',search:'후보 곡 검색',more:'더 보기'},
} as const;
