import type { BotActivityStatus, UiLocale } from './types.ts';

// Shared by the worker and both views. Adding a status requires three labels.
export const BOT_STATUS_STRINGS = {
  'zh-CN': {
    Paused: '已暂停',
    NeedsOwner: '需要你',
    Blocked: '审批·阻塞',
    WaitingAnswer: '等待回复',
    Working: '工作中',
    Error: '错误',
    Idle: '空闲',
  },
  'en': {
    Paused: 'Paused',
    NeedsOwner: 'Needs You',
    Blocked: 'Blocked',
    WaitingAnswer: 'Waiting',
    Working: 'Working',
    Error: 'Error',
    Idle: 'Idle',
  },
  'ko': {
    Paused: '일시 정지',
    NeedsOwner: '결정 대기',
    Blocked: '승인·차단',
    WaitingAnswer: '응답 대기',
    Working: '작업 중',
    Error: '오류',
    Idle: '대기 중',
  },
} satisfies Record<UiLocale, Record<BotActivityStatus['kind'], string>>;
