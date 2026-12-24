import { homedir } from 'node:os';
import { join } from 'node:path';
import type { WorldSnapshot } from './types.ts';

// Same provenance and file allowlist as owner-contacts.ts. Only the latest
// timestamp per known target is selected, never message or receipt content.
// The worker owns the session watermark, initial baseline and visibility gates.
const FRESH_MS = 8_000;
// Orca desktop also uses bare UUID caller keys. Excluding only bot prefixes
// would include CLI and integration sends. Match exactly 8-4-4-4-12 hex.
const desktopUuid = [8,4,4,4,12].map(n => '[0-9A-Fa-f]'.repeat(n)).join('-');
const queries = {
  'agent-session-domain.db': `SELECT session_id AS target, max(accepted_at) AS at
    FROM agent_session_command_receipts
    WHERE accepted_at BETWEEN ? AND ?
      AND (caller_key = 'desktop-renderer' OR (
        caller_key NOT LIKE 'bot:%' AND caller_key NOT LIKE 'bot-chat:%'
        AND caller_key GLOB '${desktopUuid}'))
      AND method = 'agentSession.send' AND status = 'accepted'
      AND session_id IN (SELECT value FROM json_each(?))
    GROUP BY session_id ORDER BY at DESC LIMIT 64`,
  'bot-items.sqlite': `SELECT i.owner_bot_id AS target, max(e.created_at) AS at
    FROM item_events e JOIN items i ON e.item_uid = i.uid
    WHERE e.created_at BETWEEN ? AND ?
      AND e.kind = 'commented' AND json_extract(e.actor, '$.kind') = 'owner'
      AND i.owner_bot_id IN (SELECT value FROM json_each(?))
    GROUP BY i.owner_bot_id ORDER BY at DESC LIMIT 64`,
} as const;
type Database = import('node:sqlite').DatabaseSync;
type Receipt = { botId: string; at: number };
type File = keyof typeof queries;

export function collectOwnerReceipts(snapshot: WorldSnapshot, now: number,
  open: (file: File) => Database): Receipt[] {
  if (!snapshot.initialSyncComplete || !snapshot.runtime.connected || !Number.isSafeInteger(now)) return [];
  const newest = new Map<string, number>();
  const since = Math.max(1, now - FRESH_MS);
  for (const file of Object.keys(queries) as File[]) {
    const sessions = file === 'agent-session-domain.db';
    const index = sessions ? snapshot.chatIndex : snapshot.bots;
    const targets = Object.keys(index);
    if (!targets.length) continue;
    try {
      const db = open(file);
      try {
        db.exec('PRAGMA query_only = ON; PRAGMA trusted_schema = OFF; PRAGMA busy_timeout = 0');
        const rows = db.prepare(queries[file]).all(since, now, JSON.stringify(targets));
        for (const {target, at} of rows) {
          if (typeof target !== 'string' || !Object.hasOwn(index, target) ||
              typeof at !== 'number' || !Number.isSafeInteger(at) || at < since || at > now) continue;
          const botId = sessions ? snapshot.chatIndex[target] : target;
          if (Object.hasOwn(snapshot.bots, botId) && at > (newest.get(botId) ?? 0)) newest.set(botId, at);
        }
      } finally { db.close(); }
    } catch { /* A missing, busy or incompatible local file contributes no events. */ }
  }
  return Array.from(newest, ([botId, at]) => ({botId, at})).sort((a, b) => a.at - b.at);
}

export async function recentOwnerReceipts(snapshot: WorldSnapshot, now: number): Promise<Receipt[]> {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const dir = join(homedir(), 'Library', 'Application Support', 'Orca');
    return collectOwnerReceipts(snapshot, now, file => new DatabaseSync(join(dir, file), {readOnly: true}));
  } catch { return []; }
}
