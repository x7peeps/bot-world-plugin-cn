export const CAPTURE_VISUAL_COPY={
  'zh-CN':{
    title:'画面热切换 · 仅试播演练',notice:'只换花瓣群桌的内置装饰。不会换窗口、重载插件或中断音频。正式直播不开放。',
    reviewed:'我已审看试播素材',choose:'选择内置装饰',prepare:'在现有窗口预加载',rollback:'预加载上一版',apply:'确认切换',cancel:'取消预加载',refresh:'检查准备状态',
    active:'当前画面',candidate:'预加载画面',base:'原办公室',windows:'杏色拱窗',records:'青蓝唱片机',
    idle:'可准备一张素材。',preloading:'等待同一窗口验图，现有画面继续。',ready:'素材已在后台准备好，确认后才切换。',committing:'等待当前画面绘制回执。',
    applied:'现有窗口已绘制。',failed:'未能应用，保留上一张画面。',limited:'已到试播切换频率上限。',denied:'操作未获授权或场景不适用。',
    busy:'另一张素材正在准备。',notReady:'采集窗口尚未准备好。',
  },
  en:{
    title:'Visual switching · rehearsal only',notice:'Changes built-in Petal Office art only. No new window, plugin reload or audio interruption. Unavailable in live mode.',
    reviewed:'I reviewed the rehearsal art',choose:'Choose built-in art',prepare:'Preload in the current window',rollback:'Preload the previous version',apply:'Confirm switch',cancel:'Cancel preload',refresh:'Check readiness',
    active:'On canvas',candidate:'Preloading',base:'Original office',windows:'Apricot arches',records:'Lagoon turntable',
    idle:'Ready to prepare artwork.',preloading:'Waiting for the same capture window. The current image stays on canvas.',ready:'Ready offscreen. Confirm to switch.',committing:'Waiting for the new paint receipt.',
    applied:'Painted in the current window.',failed:'Not applied. The last image is still available.',limited:'Rehearsal switch rate limit reached.',denied:'This operation or scene is not authorized.',
    busy:'Another image is being prepared.',notReady:'The capture window is not ready yet.',
  },
  ko:{
    title:'화면 전환 · 리허설 전용',notice:'꽃잎 사무실의 내장 장식만 바꿉니다. 창과 플러그인, 오디오는 유지됩니다. 실제 방송에서는 사용할 수 없습니다.',
    reviewed:'리허설 장식을 확인했습니다',choose:'내장 장식 선택',prepare:'현재 창에 미리 불러오기',rollback:'이전 버전 미리 불러오기',apply:'전환 확인',cancel:'미리 불러오기 취소',refresh:'준비 상태 확인',
    active:'현재 화면',candidate:'준비 중인 화면',base:'기존 사무실',windows:'살구색 아치 창',records:'청록색 턴테이블',
    idle:'장식을 준비할 수 있습니다.',preloading:'같은 캡처 창에서 검사 중입니다. 기존 화면은 그대로 유지됩니다.',ready:'보이지 않는 곳에서 준비했습니다. 확인하면 전환합니다.',committing:'전환된 화면의 표시 결과를 기다립니다.',
    applied:'현재 창에 표시했습니다.',failed:'적용하지 못했습니다. 이전 화면을 유지합니다.',limited:'리허설 전환 횟수 제한에 도달했습니다.',denied:'허용되지 않은 작업 또는 장면입니다.',
    busy:'다른 장식을 준비 중입니다.',notReady:'캡처 창이 아직 준비되지 않았습니다.',
  },
} as const;
