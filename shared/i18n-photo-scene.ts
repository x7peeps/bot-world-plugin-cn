export const PHOTO_EXHIBIT_COPY={
  'zh-CN':{title:'直播摄影棚',area:'摄影区',subtitle:'原创像素风景',detail:'山间暮色'},
  en:{title:'Photo Studio',area:'Photo Studio',subtitle:'Original pixel art',detail:'Dusk'},
  ko:{title:'촬영 스튜디오',area:'촬영 구역',subtitle:'창작 픽셀 풍경',detail:'산의 저녁'},
} as const;

export const PHOTO_PLACEMENT_COPY={
  'zh-CN':{grab:'拖动摄影台',reset:'摄影台复位'},
  en:{grab:'Move the photo exhibit',reset:'Restore the photo exhibit'},
  ko:{grab:'사진 전시대 이동',reset:'사진 전시대 초기화'},
} as const;

export const PHOTO_LOCAL_CARD={
  'zh-CN':{label:'本地演示',title:'桌面木支架',intro:'让桌面多一点秩序。'},
  en:{label:'Local demo',title:'Wooden desk stand',intro:'A little more order on your desk.'},
  ko:{label:'로컬 예시',title:'원목 책상 받침대',intro:'책상을 한결 정돈해요.'},
} as const;

export const PHOTO_MEDIA_COPY={
  'zh-CN':{
    title:'摄影展示与本地展品',note:'仅导入你有权公开展示的图片。勾选确认后，办公室和直播采集会显示缩略图；不会开启摄像头、挂车或向平台发送商品。',
    gallery:'摄影照片',product:'展品',name:'短标题',intro:'一句介绍（最多 49 字）',file:'选择本机图片',
    approval:'我有权公开展示此图片和介绍，且不含隐私',save:'导入并保存',remove:'清除本地展示副本',removeGallery:'恢复原创风景',
    status:'已保存',failure:'未保存：请确认授权，并选择合规的 JPEG、PNG 或 WebP 静态图。',ready:'已配置',empty:'未配置',
    display:'Bot 到访与展品图卡',demo:'展示本地演示',custom:'轮播已授权本地展品',off:'关闭自动到访与图卡',card:'本地展品',galleryCredit:'已授权本地图像',
  },
  en:{
    title:'Photography and local exhibits',note:'Choose only images you may display publicly. Approved thumbnails appear in the office and capture; this does not use a camera, product listing, or platform send.',
    gallery:'Photograph',product:'Exhibit',name:'Short title',intro:'Short description (49 characters max)',file:'Choose a local image',
    approval:'I may publicly show this image and description, and they contain no private information',save:'Import and save',remove:'Remove the local display copy',removeGallery:'Restore original artwork',
    status:'Saved',failure:'Not saved. Confirm permission and choose an approved JPEG, PNG, or WebP still.',ready:'Configured',empty:'Not configured',
    display:'Coworker visits and exhibit cards',demo:'Show the local demo',custom:'Rotate approved local exhibits',off:'Disable automatic visits and cards',card:'Local exhibit',galleryCredit:'Approved local image',
  },
  ko:{
    title:'사진과 로컬 전시품',note:'공개 표시 권한이 있는 이미지만 선택하세요. 승인된 썸네일은 사무실과 방송 캡처에 표시됩니다. 카메라, 상품 등록, 플랫폼 전송은 사용하지 않습니다.',
    gallery:'전시 사진',product:'전시품',name:'짧은 제목',intro:'짧은 소개 (최대 49자)',file:'로컬 이미지 선택',
    approval:'공개 표시 권한이 있으며 이미지와 소개에 개인정보가 없습니다',save:'가져와 저장',remove:'로컬 표시 사본 삭제',removeGallery:'창작 이미지 복원',
    status:'저장됨',failure:'저장되지 않았습니다. 권한을 확인하고 JPEG, PNG 또는 WebP 정지 이미지를 선택하세요.',ready:'설정됨',empty:'미설정',
    display:'동료 방문과 전시품 카드',demo:'로컬 예시 표시',custom:'승인된 로컬 전시품 순환',off:'자동 방문과 카드 끄기',card:'로컬 전시품',galleryCredit:'승인된 로컬 이미지',
  },
} as const;

export const PHOTO_STUDIO_COPY={
  'zh-CN':{
    backdrop:'全景 LED 背景屏',note:'三拼屏默认每 45 秒柔和换景。可选择原创风景或导入最多四张授权静态图片；相机仅像素道具。',
    mode:'换景方式',interval:'每幕秒数',applyInterval:'保存间隔',intervalNote:'默认 45 秒，允许 10–300 秒整数。固定或暂停时不自动变化。',badInterval:'请输入 10–300 秒的整数。',
    order:'勾选轮播背景，使用箭头调整顺序（至少保留一幕）。',include:'加入轮播',up:'上移',down:'下移',restore:'恢复默认轮播（保留已导入图片）',
    importScene:'导入本地背景图',approveScene:'我有权公开展示此背景图，且图片不含隐私',deleteScene:'删除背景副本',full:'四个背景位已满，请先删除一张。',
    'custom-1':'自定义 1','custom-2':'自定义 2','custom-3':'自定义 3','custom-4':'自定义 4',
    auto:'自动换景',pause:'停止轮换',fixed:'固定',gallery:'原创展片',
    sunset:'山间日落',garden:'绿意庭院',city:'城市夜景',snow:'冬日雪景',
  },
  en:{
    backdrop:'Panoramic LED backdrop',note:'Three panels rotate every 45 seconds by default. Use original art or up to four approved local stills. The camera is a pixel prop only.',
    mode:'Rotation mode',interval:'Seconds per scene',applyInterval:'Save interval',intervalNote:'Default 45; use a whole number from 10–300. Fixed and paused modes do not rotate.',badInterval:'Enter a whole number from 10–300.',
    order:'Select a playlist and move items up or down (keep at least one).',include:'Include in rotation',up:'Move up',down:'Move down',restore:'Restore default rotation (keep imported images)',
    importScene:'Import local backdrop',approveScene:'I may show this backdrop publicly, and it contains no private information',deleteScene:'Delete backdrop copy',full:'All four slots are occupied. Delete one first.',
    'custom-1':'Custom 1','custom-2':'Custom 2','custom-3':'Custom 3','custom-4':'Custom 4',
    auto:'Rotate scenes',pause:'Pause rotation',fixed:'Fixed',gallery:'Original print',
    sunset:'Mountain sunset',garden:'Garden courtyard',city:'City night',snow:'Winter snow',
  },
  ko:{
    backdrop:'파노라마 LED 배경',note:'세 화면은 기본 45초마다 전환됩니다. 창작 풍경 또는 승인된 로컬 정지 이미지 네 장을 사용할 수 있습니다. 카메라는 픽셀 장식입니다.',
    mode:'전환 방식',interval:'장면당 초',applyInterval:'간격 저장',intervalNote:'기본 45초, 10–300초 정수를 입력합니다. 고정 또는 일시 정지에서는 자동 전환하지 않습니다.',badInterval:'10–300 사이의 정수를 입력하세요.',
    order:'순환할 배경을 선택하고 화살표로 순서를 바꾸세요(한 장 이상 필요).',include:'순환에 포함',up:'위로 이동',down:'아래로 이동',restore:'기본 순환 복원(가져온 이미지 유지)',
    importScene:'로컬 배경 가져오기',approveScene:'이 배경의 공개 표시 권한이 있으며 개인정보가 없습니다',deleteScene:'배경 사본 삭제',full:'배경 네 자리가 모두 찼습니다. 먼저 한 장을 삭제하세요.',
    'custom-1':'사용자 1','custom-2':'사용자 2','custom-3':'사용자 3','custom-4':'사용자 4',
    auto:'자동 배경 전환',pause:'배경 전환 멈춤',fixed:'고정',gallery:'창작 사진',
    sunset:'산의 노을',garden:'초록 정원',city:'도시 야경',snow:'겨울 설경',
  },
} as const;

export const PHOTO_ALBUM_COPY={
  'zh-CN':{title:'本地授权摄影相册',note:'配置本地只读相册缓存后，默认每 5 秒随机换一张横屏照片。手动固定原背景仍可使用。',
    auto:'相册自动轮播',pause:'暂停在当前照片',manual:'使用原有布景',ready:'相册轮播中',paused:'照片已固定',waiting:'等待相册照片',offline:'相册暂不可用',loading:'照片载入中',unconfigured:'未配置授权相册缓存（插件设置）'},
  en:{title:'Approved local photo album',note:'After the read-only album cache is configured, a landscape photograph changes every five seconds. Manual scenic backdrops are still available.',
    auto:'Rotate album',pause:'Hold current photo',manual:'Use scenic backdrops',ready:'Album rotating',paused:'Photo held',waiting:'Waiting for photos',offline:'Album unavailable',loading:'Loading photo',unconfigured:'Approved album cache not configured (plugin settings)'},
  ko:{title:'승인된 로컬 사진 앨범',note:'읽기 전용 앨범 캐시를 설정하면 가로 사진이 기본 5초마다 바뀝니다. 기존 배경도 고정할 수 있습니다.',
    auto:'앨범 자동 순환',pause:'현재 사진 고정',manual:'기존 배경 사용',ready:'앨범 순환 중',paused:'사진 고정됨',waiting:'사진 대기 중',offline:'앨범 연결 불가',loading:'사진 불러오는 중',unconfigured:'승인 앨범 캐시 미설정 (플러그인 설정)'},
} as const;
