export const MOVIE_BILLBOARDS_COPY={
  'zh-CN':{
    owner:{title:'左侧海报'},
    cinema:{title:'右侧海报'},
    editorTitle:'电影灯箱 · 本机设置',
    editorNote:'仅选择有权展示的本地图片；确认后会显示在直播与采集画面。原图、文件名、路径和元数据不会随画面传输。没有热榜连接。',
    title:'内部标签（可留空）',select:'选择本地图片',approve:'我确认有权公开展示图片，且图中没有私密信息',
    import:'导入并展示',makeDefault:'同时保存为恢复默认图',restore:'恢复默认图',rename:'保存内部标签',visible:'显示灯箱',clear:'删除插件内副本',
    saved:'已保存',failed:'未保存：请确认授权、图片格式、尺寸或内部标签。',
  },
  en:{
    owner:{title:'Left poster'},
    cinema:{title:'Right poster'},
    editorTitle:'Movie lightboxes · Local settings',
    editorNote:'Select only images you have permission to display. Approval displays them in live and capture views. Original files, filenames, paths and metadata are not transmitted. No chart connection.',
    title:'Internal label (optional)',select:'Choose a local image',approve:'I have permission for public display and the image contains no private information',
    import:'Import and display',makeDefault:'Also save as the restore default',restore:'Restore default',rename:'Save internal label',visible:'Show lightbox',clear:'Remove plugin copy',
    saved:'Saved',failed:'Not saved: verify approval, image format/size or internal label.',
  },
  ko:{
    owner:{title:'왼쪽 포스터'},
    cinema:{title:'오른쪽 포스터'},
    editorTitle:'영화 라이트박스 · 로컬 설정',
    editorNote:'공개 표시 권한이 있는 로컬 이미지만 선택하세요. 승인 후 방송 및 캡처에 표시되며 원본 파일, 이름, 경로, 메타데이터는 전송되지 않습니다. 순위 연결 없음.',
    title:'내부 라벨 (선택)',select:'로컬 이미지 선택',approve:'공개 표시 권한이 있으며 이미지에 개인정보가 없습니다',
    import:'가져와 표시',makeDefault:'복원 기본 이미지로도 저장',restore:'기본 이미지 복원',rename:'내부 라벨 저장',visible:'라이트박스 표시',clear:'플러그인 사본 삭제',
    saved:'저장됨',failed:'저장 실패: 승인, 이미지 형식/크기, 내부 라벨을 확인하세요.',
  },
} as const;

export const MOVIE_PLACEMENT_COPY={
  'zh-CN':{grab:'拖动这块电影灯箱',reset:'这块灯箱放回默认位置'},
  en:{grab:'Move this cinema lightbox',reset:'Restore this lightbox to its original spot'},
  ko:{grab:'이 영화 안내판 이동',reset:'이 영화 안내판만 원래 위치로'},
} as const;
