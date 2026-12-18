/** A forwarded line is cut here; a described error with its first stack frame stays far below. */
const MAX_LOG_LINE_CHARS = 600;

let lastReportedLine: string | null = null;

export type UiSurface = 'panel' | 'editor';

/**
 * Reports a failure that would otherwise leave the page half painted with no trace.
 *
 * 1.1.1 lost the zh-CN render crash exactly there: `boot` and the language toggle caught it
 * and threw it away. The line goes to the frame console and, through the worker, to the plugin
 * logs (`orca plugin logs`). A line that repeats the previous one is dropped, so a crash on
 * every state update cannot flood the log.
 */
export function reportUiError(surface: UiSurface, context: string, err: unknown): void {
  const line = `${context} failed: ${describeError(err)}`;
  if (line === lastReportedLine) {
    return;
  }
  lastReportedLine = line;
  console.error(`[bot-world:${surface}] ${line}`, err);
  forwardToWorkerLog(surface, line);
}

function describeError(err: unknown): string {
  if (!(err instanceof Error)) {
    return String(err);
  }
  const frame = err.stack?.split('\n').find((row) => row.trim().startsWith('at '));
  return frame ? `${err.name}: ${err.message} (${frame.trim()})` : `${err.name}: ${err.message}`;
}

function forwardToWorkerLog(surface: UiSurface, line: string): void {
  // Outside the Orca frame shell there is no bridge; the console line is the whole report.
  if (typeof orca === 'undefined') {
    return;
  }
  const message = line.slice(0, MAX_LOG_LINE_CHARS);
  orca.plugin.request('botWorld.reportUiError', { surface, message }).catch((forwardErr: unknown) => {
    // Nothing is left to report to: the console already holds the original error.
    console.warn('[bot-world] could not forward the error to the plugin logs', forwardErr);
  });
}
