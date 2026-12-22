import type { UiLocale } from '../src/types.ts';

type DetailKey = 'xp'|'gift'|'same'|'table'|'shelf'|'stored'|'display';

export const OFFICE_DETAIL_STRINGS = {
  'zh-CN': {
    xp:'XP 装备 · 随等级解锁', gift:'角色赠礼 · 随同事保存', same:'同款只摆一件',
    table:'已摆桌面', shelf:'已摆侧桌', stored:'没空位，仍在册', display:'摆件小屏（不播放任务）',
  },
  en: {
    xp:'XP equipment · unlocked by level', gift:'Role gift · stays with this coworker', same:'Matching items share one display',
    table:'On desk', shelf:'On side stand', stored:'Stored until space opens up', display:'Decorative display (no task activity)',
  },
  ko: {
    xp:'XP 장비 · 레벨 보상', gift:'역할 선물 · 동료별 보관', same:'같은 소품은 하나만 전시',
    table:'책상에 전시', shelf:'보조 선반에 전시', stored:'자리가 없어 보관 중', display:'장식 모니터 (작업 내용 표시 안 함)',
  },
} as const satisfies Record<UiLocale, Record<DetailKey,string>>;
