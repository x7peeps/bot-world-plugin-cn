export const LIVE_CAPTURE_MENU_COPY={
  'zh-CN':{
    title:'直播采集',showTools:'显示原工具栏',running:'采集画面：运行中',stopped:'采集画面：已停止',
    black:'停止时预览是黑的，正常。',start:'启动办公室采集画面',stop:'停止采集',copy:'复制采集链接',
    test:'测试预览（非真实观众）',private:'打开弹幕/回复控台',onlyYou:'只有你能看',
    note:'这里只给直播伴侣抓 Bot World 办公室画面；不会自动开播、不拍摄像头、不发弹幕、不播放语音。',
    offline:'未连接（开播测试时才有）',copied:'已复制链接',manual:'请手动复制采集链接',busy:'正在处理…',
    occupied:'另一个窗口正在使用采集。',failed:'没能完成，请重试。',closing:'画面已停止，稍后可以再启动。',
    leave:'返回办公室',privateTitle:'弹幕/回复控台',botConversation:'Bot 对话（仅本机操作窗）',
  },
  en:{
    title:'Live capture',showTools:'Show the office toolbar',running:'Capture: Running',stopped:'Capture: Stopped',
    black:'A black preview is normal when stopped.',start:'Start office capture',stop:'Stop capture',copy:'Copy capture link',
    test:'Test preview (not real viewers)',private:'Open chat / reply controls',onlyYou:'Only you can see this',
    note:'For your streaming app to capture the Bot World office. It won’t go live, use the camera, send chat or play voice automatically.',
    offline:'Not connected (available during a live test)',copied:'Link copied',manual:'Copy the capture link manually',busy:'Working…',
    occupied:'Another window is using capture.',failed:'Couldn’t complete. Try again.',closing:'Capture stopped. You can restart it shortly.',
    leave:'Return to the office',privateTitle:'Chat / reply controls',botConversation:'Bot conversation (private controls)',
  },
  ko:{
    title:'라이브 캡처',showTools:'사무실 도구 모음 표시',running:'캡처 화면: 실행 중',stopped:'캡처 화면: 중지됨',
    black:'중지 상태에서 미리 보기가 검은색인 것은 정상입니다.',start:'사무실 화면 캡처 시작',stop:'캡처 중지',copy:'캡처 링크 복사',
    test:'테스트 미리 보기 (실제 시청자 아님)',private:'채팅 및 답장 제어판 열기',onlyYou:'나에게만 표시',
    note:'방송 앱에서 Bot World 사무실을 캡처하는 기능입니다. 자동 방송, 카메라, 채팅 전송 또는 음성 재생은 하지 않습니다.',
    offline:'연결되지 않음 (방송 테스트 중 사용 가능)',copied:'링크를 복사했습니다',manual:'캡처 링크를 직접 복사하세요',busy:'처리 중…',
    occupied:'다른 창에서 캡처를 사용 중입니다.',failed:'하지 못했습니다. 다시 시도하세요.',closing:'캡처를 중지했습니다. 잠시 뒤 다시 시작할 수 있습니다.',
    leave:'사무실로 돌아가기',privateTitle:'채팅 및 답장 제어판',botConversation:'봇 대화 (개인 조작 창)',
  },
} as const;

export const PRIVATE_BOT_CONVERSATION_COPY={
 'zh-CN':{recent:'最近的请求与回复',empty:'没有此 Bot 的已同步消息。',from:'Bot 发来',to:'发给 Bot',open:'打开 Orca 完整对话',hint:'仅在操作窗显示。若正在采集整个窗口，请不要展开私聊。'},
 en:{recent:'Recent requests and replies',empty:'No synced messages for this bot.',from:'From bot',to:'To bot',open:'Open full chat in Orca',hint:'Operator window only. Do not open private chat if you are capturing this whole window.'},
 ko:{recent:'최근 요청 및 답변',empty:'동기화된 봇 메시지가 없습니다.',from:'봇이 보냄',to:'봇에게 보냄',open:'Orca에서 전체 대화 열기',hint:'조작 창에만 표시됩니다. 이 창 전체를 캡처 중이면 비공개 대화를 열지 마세요.'},
} as const;

export const CAPTURE_RESOLUTION_COPY={
 'zh-CN':{title:'新采集链接分辨率',note:'复制新链接后，在直播伴侣网页源中设置同样的宽高。不会自动改变已经绑定的直播源。窗口只等比缩小，不放大；1440p 负载更高，实际帧率视设备而定。',failed:'分辨率未能保存，请重试。'},
 en:{title:'New capture link resolution',note:'After copying the new link, set your streaming browser source to the same width and height. The currently bound source is not changed automatically. Smaller viewports scale down only. 1440p is heavier; actual FPS depends on the device.',failed:'Resolution could not be saved. Try again.'},
 ko:{title:'새 캡처 링크 해상도',note:'새 링크를 복사한 뒤 방송 앱의 브라우저 소스를 같은 너비와 높이로 설정하세요. 이미 연결된 소스는 자동 변경되지 않습니다. 작은 뷰포트에서는 비율을 유지하며 축소만 합니다. 1440p는 부하가 높으며 실제 FPS는 기기에 따라 달라집니다.',failed:'해상도를 저장하지 못했습니다. 다시 시도하세요.'},
} as const;
