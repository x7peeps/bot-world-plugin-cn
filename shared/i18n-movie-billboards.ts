export const MOVIE_BILLBOARDS_COPY={
  'zh-CN':{
    owner:{title:'个人海报',caption:'待导入主人图'},
    cinema:{title:'复仇者联盟5',caption:'待获准海报'},
    localPoster:'本机海报',
    editorTitle:'电影灯箱 · 本机设置',
    editorNote:'仅选择有权展示的本地图片；确认后会显示在直播与采集画面。原图、文件名、路径和元数据不会随画面传输。没有热榜连接。',
    title:'海报标题',select:'选择本地图片',approve:'我确认有权公开展示图片，且图中没有私密信息',
    import:'导入并展示',makeDefault:'同时保存为恢复默认图',restore:'恢复默认图',rename:'修改标题',visible:'显示灯箱',clear:'删除插件内副本',
    saved:'已保存',failed:'未保存：请确认授权、图片格式、尺寸和标题。',
  },
  en:{
    owner:{title:'Personal Poster',caption:'Import Owner Art'},
    cinema:{title:'Avengers 5',caption:'Awaiting Approved Art'},
    localPoster:'Local Poster',
    editorTitle:'Movie lightboxes · Local settings',
    editorNote:'Select only images you have permission to display. Approval displays them in live and capture views. Original files, filenames, paths and metadata are not transmitted. No chart connection.',
    title:'Poster title',select:'Choose a local image',approve:'I have permission for public display and the image contains no private information',
    import:'Import and display',makeDefault:'Also save as the restore default',restore:'Restore default',rename:'Change title',visible:'Show lightbox',clear:'Remove plugin copy',
    saved:'Saved',failed:'Not saved: verify approval, image format/size and title.',
  },
  ko:{
    owner:{title:'개인 포스터',caption:'소유자 이미지 가져오기'},
    cinema:{title:'어벤져스 5',caption:'승인 이미지 대기'},
    localPoster:'로컬 포스터',
    editorTitle:'영화 라이트박스 · 로컬 설정',
    editorNote:'공개 표시 권한이 있는 로컬 이미지만 선택하세요. 승인 후 방송 및 캡처에 표시되며 원본 파일, 이름, 경로, 메타데이터는 전송되지 않습니다. 순위 연결 없음.',
    title:'포스터 제목',select:'로컬 이미지 선택',approve:'공개 표시 권한이 있으며 이미지에 개인정보가 없습니다',
    import:'가져와 표시',makeDefault:'복원 기본 이미지로도 저장',restore:'기본 이미지 복원',rename:'제목 변경',visible:'라이트박스 표시',clear:'플러그인 사본 삭제',
    saved:'저장됨',failed:'저장 실패: 승인, 이미지 형식/크기, 제목을 확인하세요.',
  },
} as const;

export const MOVIE_PLACEMENT_COPY={
  'zh-CN':{grab:'拖动这块电影灯箱',reset:'这块灯箱放回默认位置'},
  en:{grab:'Move this cinema lightbox',reset:'Restore this lightbox to its original spot'},
  ko:{grab:'이 영화 안내판 이동',reset:'이 영화 안내판만 원래 위치로'},
} as const;
