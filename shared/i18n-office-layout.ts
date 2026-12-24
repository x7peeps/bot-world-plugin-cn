import type {UiLocale} from '../src/types.ts';
import {OFFICE_ACTIVITIES} from './i18n-office-activities.ts';
import type {StartupRoomObjectId} from './office-layout.ts';

export const LAYOUT_COPY={
  'zh-CN':{warehouse:'物品仓库',drag:'拖出库存到空地；地图物件也可直接拖动。',emptyStock:'库存为空。点选地图物品即可收回。',keyboard:'方向键移动预览，Enter 放置，Esc 取消。',open:'摆放物品',stock:'库存物品',place:'从库存放置',store:'收回库存',backup:'恢复上次摆放备份',showcase:'成果展板',rack:'展示架',whiteboard:'白板',done:'完成摆放',hint:'选中物件，拖到空地。绿色可放，红色不可放。',pick:'选择物件',undo:'撤销上一次',reset:'复位所选',invalid:'此处放不下，或会挡住走道。',failed:'不能移动：该物件正在使用，或位置已改变。',ready:'已保存到这间办公室。',token:'Token 用量牌',version:'插件公告牌',ownerMovie:'左侧电影灯箱',cinemaMovie:'右侧电影灯箱',photo:'摄影展台',records:'唱片机',left:'向左一格',right:'向右一格',up:'向上一格',down:'向下一格'},
  en:{warehouse:'Object stockroom',drag:'Drag a stored item onto free floor, or drag an object already in the room.',emptyStock:'Stock is empty. Select an object in the room to store it.',keyboard:'Arrows move the preview, Enter places, Esc cancels.',open:'Arrange office',stock:'Stored objects',place:'Place from stock',store:'Return to stock',backup:'Restore last layout backup',showcase:'Work showcase',rack:'Display rack',whiteboard:'Whiteboard',done:'Done arranging',hint:'Select an object and drag it onto free floor. Green fits; red does not.',pick:'Choose object',undo:'Undo last move',reset:'Reset selected',invalid:'This does not fit or would block a walkway.',failed:'Cannot move: the object is in use or its position changed.',ready:'Saved to this office.',token:'Token usage board',version:'Plugin notice board',ownerMovie:'Left movie lightbox',cinemaMovie:'Right movie lightbox',photo:'Photo exhibit',records:'Record player',left:'One tile left',right:'One tile right',up:'One tile up',down:'One tile down'},
  ko:{warehouse:'물건 보관함',drag:'보관품을 빈 바닥으로 끌거나 배치된 물건을 직접 끄세요.',emptyStock:'보관함이 비었습니다. 배치된 물건을 선택하여 회수하세요.',keyboard:'방향키로 미리보기 이동, Enter 배치, Esc 취소.',open:'사무실 배치',stock:'보관 중인 물건',place:'보관함에서 배치',store:'보관함으로 회수',backup:'마지막 배치 백업 복원',showcase:'성과 전시판',rack:'전시 선반',whiteboard:'화이트보드',done:'배치 완료',hint:'물건을 골라 빈 바닥으로 끄세요. 초록색은 가능, 빨간색은 불가입니다.',pick:'물건 선택',undo:'마지막 이동 취소',reset:'선택 항목 초기화',invalid:'공간이 부족하거나 통로가 막힙니다.',failed:'사용 중이거나 위치가 바뀐 물건은 이동할 수 없습니다.',ready:'이 사무실에 저장했습니다.',token:'토큰 사용량 보드',version:'플러그인 공지판',ownerMovie:'왼쪽 영화 라이트박스',cinemaMovie:'오른쪽 영화 라이트박스',photo:'사진 전시대',records:'턴테이블',left:'왼쪽 한 칸',right:'오른쪽 한 칸',up:'위쪽 한 칸',down:'아래쪽 한 칸'},
} as const;
const DECOR_COPY={
 'zh-CN':{'decor.cafe-west':'左咖啡圆桌','decor.cafe-east':'右咖啡圆桌','decor.roll-holder':'健身收纳筒','decor.tree':'圣诞树'},
 en:{'decor.cafe-west':'Left café table','decor.cafe-east':'Right café table','decor.roll-holder':'Gym roll holder','decor.tree':'Christmas tree'},
 ko:{'decor.cafe-west':'왼쪽 카페 원탁','decor.cafe-east':'오른쪽 카페 원탁','decor.roll-holder':'운동 매트 보관통','decor.tree':'크리스마스 트리'},
} as const;
export function layoutObjectLabel(id:StartupRoomObjectId,locale:UiLocale):string {
  const text=LAYOUT_COPY[locale];
  if(id in DECOR_COPY[locale])return DECOR_COPY[locale][id as keyof typeof DECOR_COPY.en];
  switch(id){
    case 'token-board':return text.token;
    case 'version-board':return text.version;
    case 'movie.owner':return text.ownerMovie;
    case 'movie.cinema':return text.cinemaMovie;
    case 'showcase-board':return text.showcase;
    case 'display-rack':return text.rack;
    case 'whiteboard':return text.whiteboard;
    case 'photo-corner':return text.photo;
    case 'records':return text.records;
    default:return id in OFFICE_ACTIVITIES[locale].facilities?
      OFFICE_ACTIVITIES[locale].facilities[id as keyof typeof OFFICE_ACTIVITIES.en.facilities]:id;
  }
}
