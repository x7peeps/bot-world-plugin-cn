import type { UiLocale } from '../src/types.ts';
import type { HolidayId, HolidaySettings } from './holiday-calendar.ts';

type HolidayCopy = Record<'title' | 'close' | 'enabled' | 'region' | 'zone' | 'preview' | 'stop' |
  'automatic' | 'today' | 'none' | 'off' | 'timing' | 'previewHint' | 'temporary', string> & {
  regions: Record<HolidaySettings['regions'][number], string>;
  zones: Record<'local' | 'shanghai' | 'seoul' | 'newYork' | 'losAngeles' | 'utc', string>;
  names: Record<HolidayId, string>;
};

export const HOLIDAY_STRINGS = {
  'zh-CN': {
    title: '节日装饰', close: '关闭', enabled: '显示节日装饰', region: '地区（可多选）',
    zone: '时区', preview: '预览', stop: '结束预览', automatic: '自动', today: '今日', none: '日常办公室', off: '已停用',
    timing: '节日前 3 天起展示，节日次日撤下。当天节日优先，其次选最近的节日。圣诞装饰 12 月 20 日至 1 月 5 日，保留跨年与元旦主题。',
    previewHint: '预览仅在当前页面生效，忽略日期和地区。选择「自动」恢复日历。',
    temporary: '无法保存到设备，更改仅在本次打开时有效。',
    regions: { CN: '中国', KR: '韩国', US: '美国', INTL: '国际' },
    zones: { local: '设备本地时间', shanghai: '上海', seoul: '首尔', newYork: '纽约', losAngeles: '洛杉矶', utc: '协调世界时' },
    names: {
      newYear: '元旦', lunarNewYear: '春节', seollal: '韩国春节', lantern: '元宵节', valentine: '情人节',
      women: '国际妇女节', earth: '地球日', labor: '五一劳动节', children: '六一儿童节', childrenKR: '韩国儿童节',
      dragonBoat: '端午节', qixi: '七夕节', midAutumn: '中秋节', chuseok: '韩国秋夕', national: '中国国庆节',
      liberation: '韩国光复节', hangul: '韩文日', independence: '美国独立日', halloween: '万圣节',
      thanksgiving: '美国感恩节', christmas: '圣诞节', eve: '跨年夜', usLabor: '美国劳动节',
    },
  },
  en: {
    title: 'Holiday decor', close: 'Close', enabled: 'Show holiday decor', region: 'Regions (select any)',
    zone: 'Time zone', preview: 'Preview', stop: 'End preview', automatic: 'Automatic', today: 'Today', none: 'Everyday office', off: 'Off',
    timing: 'Decor appears three days before a holiday and stays through the day itself. Today’s holiday takes priority, then the nearest upcoming one. Christmas decor runs December 20 through January 5, with the New Year themes still taking priority.',
    previewHint: 'Preview ignores dates and regions in this view only. Choose Automatic to follow the calendar again.',
    temporary: 'Settings could not be saved. Changes last only while this view stays open.',
    regions: { CN: 'China', KR: 'Korea', US: 'United States', INTL: 'International' },
    zones: { local: 'Device time', shanghai: 'Shanghai', seoul: 'Seoul', newYork: 'New York', losAngeles: 'Los Angeles', utc: 'Coordinated Universal Time' },
    names: {
      newYear: 'New Year’s Day', lunarNewYear: 'Spring Festival', seollal: 'Seollal', lantern: 'Lantern Festival', valentine: 'Valentine’s Day',
      women: 'International Women’s Day', earth: 'Earth Day', labor: 'May Day', children: 'Children’s Day (June 1)', childrenKR: 'Children’s Day (Korea)',
      dragonBoat: 'Dragon Boat Festival', qixi: 'Qixi Festival', midAutumn: 'Mid-Autumn Festival', chuseok: 'Chuseok', national: 'National Day (China)',
      liberation: 'Liberation Day (Korea)', hangul: 'Hangul Day', independence: 'Independence Day (US)', halloween: 'Halloween',
      thanksgiving: 'Thanksgiving (US)', christmas: 'Christmas', eve: 'New Year’s Eve', usLabor: 'Labor Day (US)',
    },
  },
  ko: {
    title: '기념일 장식', close: '닫기', enabled: '기념일 장식 표시', region: '지역 (여러 개 선택 가능)',
    zone: '시간대', preview: '미리 보기', stop: '미리 보기 종료', automatic: '자동', today: '오늘', none: '평소 사무실', off: '사용 안 함',
    timing: '기념일 3일 전부터 당일까지 장식합니다. 오늘이 기념일이면 우선 표시하고, 아니면 가장 가까운 기념일을 표시합니다. 크리스마스 장식은 12월 20일부터 1월 5일까지며 새해 테마가 우선입니다.',
    previewHint: '미리 보기는 이 화면에서만 날짜와 지역에 관계없이 적용됩니다. 달력으로 돌아가려면 자동을 선택하세요.',
    temporary: '설정을 저장할 수 없어 이 화면을 닫으면 변경 사항이 사라집니다.',
    regions: { CN: '중국', KR: '한국', US: '미국', INTL: '국제' },
    zones: { local: '기기 시간', shanghai: '상하이', seoul: '서울', newYork: '뉴욕', losAngeles: '로스앤젤레스', utc: '협정 세계시' },
    names: {
      newYear: '새해 첫날', lunarNewYear: '춘절', seollal: '설날', lantern: '원소절', valentine: '밸런타인데이',
      women: '세계 여성의 날', earth: '지구의 날', labor: '노동절 (5월 1일)', children: '어린이날 (6월 1일)', childrenKR: '어린이날 (한국)',
      dragonBoat: '단오절', qixi: '칠석', midAutumn: '중추절', chuseok: '추석', national: '중국 국경절',
      liberation: '광복절', hangul: '한글날', independence: '미국 독립기념일', halloween: '핼러윈',
      thanksgiving: '미국 추수감사절', christmas: '크리스마스', eve: '한 해의 마지막 날', usLabor: '미국 노동절',
    },
  },
} as const satisfies Record<UiLocale, HolidayCopy>;

export const CHRISTMAS_DELIVERY_COPY={
  'zh-CN':{thanks:'收到礼物啦！',pause:'接管中 · 节日动画已暂停'},
  en:{thanks:'A little gift!',pause:'Takeover active · festivities paused'},
  ko:{thanks:'선물이 왔어요!',pause:'제어권 전환 중 · 기념일 애니메이션이 멈췄어요.'},
} as const;
