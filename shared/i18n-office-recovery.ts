export const OFFICE_RECOVERY_COPY={
  'zh-CN':{
    graphics:'画面暂不可用，正在恢复。',asset:'地图素材暂未加载，正在重试。',connection:'连接暂不可用，已保留匿名办公室。',
    limited:'没有恢复。可以再试一次，不会重启 Orca。',retry:'重试画面',heading:'主人控制栏 · 不要采集此窗口',
    private:'打开私有弹幕控台',platform:'平台直播状态未核实',music:'音乐源',capture:'本机采集',
    background:'从后台返回后继续显示；没有更改采集设置。',
  },
  en:{
    graphics:'The scene is temporarily unavailable. Recovering.',asset:'Office artwork is not available yet. Retrying.',connection:'Connection unavailable. Showing the anonymous office.',
    limited:'The scene could not recover. Retry without restarting Orca.',retry:'Retry the scene',heading:'Owner controls · Do not capture this window',
    private:'Open private chat controls',platform:'Platform live status unverified',music:'Music source',capture:'Local capture',
    background:'The scene resumes on return. Capture settings are unchanged.',
  },
  ko:{
    graphics:'장면을 잠시 표시할 수 없습니다. 복구하는 중입니다.',asset:'사무실 배경을 불러오지 못했습니다. 다시 시도합니다.',connection:'연결할 수 없어 익명 사무실을 표시합니다.',
    limited:'화면을 복구하지 못했습니다. Orca를 다시 시작하지 않고 재시도할 수 있습니다.',retry:'화면 다시 시도',heading:'소유자 제어판 · 이 창을 캡처하지 마세요',
    private:'비공개 채팅 제어판 열기',platform:'플랫폼 방송 상태 미확인',music:'음악 소스',capture:'로컬 캡처',
    background:'돌아오면 화면이 다시 표시됩니다. 캡처 설정은 바뀌지 않습니다.',
  },
} as const;

export const CAPTURE_NOTICE={
  'zh-CN':{access:'采集链接不可用，请重新复制采集链接。',retrying:'采集连接暂时中断，正在自动重连。'},
  en:{access:'Capture link unavailable. Copy a new capture link.',retrying:'Capture connection interrupted. Reconnecting…'},
  ko:{access:'캡처 링크를 사용할 수 없습니다. 새 캡처 링크를 복사하세요.',retrying:'캡처 연결이 중단되었습니다. 다시 연결하는 중입니다.'},
} as const;
