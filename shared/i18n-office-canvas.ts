import type { UiLocale } from '../src/types.ts';

type CanvasTool = 'run_command' | 'edit_file' | 'write_file' | 'read_file' |
  'search_web' | 'call_mcp_tool' | 'execute';
type CanvasCopy = {
  tools: Readonly<Record<CanvasTool, string>>;
  working: readonly [string, string, string];
  waiting: readonly [string, string, string];
};

// All languages use the same slot for a given gesture so switching language
// can repaint a live sticker without rescheduling the animation.
export const OFFICE_CANVAS = {
  'zh-CN': {
    tools: { run_command: '命令', edit_file: '编辑', write_file: '写入', read_file: '读取',
      search_web: '搜索', call_mcp_tool: 'MCP', execute: '执行' },
    working: ['哒哒', '嗯嗯', '好嘞'],
    waiting: ['唔…', '咕噜', '等一下'],
  },
  en: {
    tools: { run_command: 'Cmd', edit_file: 'Edit', write_file: 'Write', read_file: 'Read',
      search_web: 'Web', call_mcp_tool: 'MCP', execute: 'Exec' },
    working: ['tap tap', 'hmm', 'got it'],
    waiting: ['hmm…', 'bloop', 'one sec'],
  },
  ko: {
    tools: { run_command: '명령', edit_file: '편집', write_file: '쓰기', read_file: '읽기',
      search_web: '검색', call_mcp_tool: 'MCP', execute: '실행' },
    working: ['톡톡', '음음', '좋아'],
    waiting: ['음…', '뽀글', '잠깐'],
  },
} as const satisfies Readonly<Record<UiLocale, CanvasCopy>>;

export function shortToolName(tool: string, locale: UiLocale): string {
  const labels = OFFICE_CANVAS[locale].tools;
  return Object.hasOwn(labels, tool) ? labels[tool as CanvasTool] : tool;
}
