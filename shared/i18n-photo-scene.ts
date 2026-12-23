export const PHOTO_EXHIBIT_COPY={
  'zh-CN':{title:'直播摄影棚',subtitle:'原创像素风景',detail:'山间暮色'},
  en:{title:'Photo Studio',subtitle:'Original pixel art',detail:'Dusk'},
  ko:{title:'촬영 스튜디오',subtitle:'창작 픽셀 풍경',detail:'산의 저녁'},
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
    backdrop:'摄影棚背景',note:'每 45 秒原创背景柔和换景。相机和三脚架只是像素道具，不会拍照或打开真实摄像头。',
    auto:'自动换景',pause:'停止轮换',fixed:'固定',gallery:'原创展片',
    sunset:'山间日落',garden:'绿意庭院',city:'城市夜景',snow:'冬日雪景',
  },
  en:{
    backdrop:'Studio backdrop',note:'Original backgrounds rotate every 45 seconds. The pixel camera and tripod are decorative only, with no photography or camera access.',
    auto:'Rotate scenes',pause:'Pause rotation',fixed:'Fixed',gallery:'Original print',
    sunset:'Mountain sunset',garden:'Garden courtyard',city:'City night',snow:'Winter snow',
  },
  ko:{
    backdrop:'스튜디오 배경',note:'창작 배경이 45초마다 부드럽게 바뀝니다. 픽셀 카메라와 삼각대는 장식이며 실제 촬영이나 카메라 접근은 없습니다.',
    auto:'자동 배경 전환',pause:'배경 전환 멈춤',fixed:'고정',gallery:'창작 사진',
    sunset:'산의 노을',garden:'초록 정원',city:'도시 야경',snow:'겨울 설경',
  },
} as const;
