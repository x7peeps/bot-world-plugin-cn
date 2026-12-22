import { homedir } from 'node:os';
import { join } from 'node:path';
import type { WorldSnapshot } from './types.ts';

type Count = { botId: string; count: number };
type Row = Record<string, unknown>;

// No transcripts, inbox previews, task titles, or message bodies. The
// orca:items address also emits automated updates, so it is not an author.
export const CONTACT_QUERIES = {
  'agent-session-domain.db': `SELECT session_id AS target, count(*) AS n
    FROM agent_session_command_receipts
    WHERE caller_key = 'desktop-renderer' AND method = 'agentSession.send'
      AND status = 'accepted' AND accepted_at >= ?
      AND session_id IN (SELECT value FROM json_each(?)) GROUP BY session_id`,
  'bot-items.sqlite': `SELECT i.owner_bot_id AS target, count(*) AS n
    FROM item_events e JOIN items i ON e.item_uid = i.uid
    WHERE e.kind = 'commented' AND json_extract(e.actor, '$.kind') = 'owner'
      AND e.created_at >= ? AND i.owner_bot_id IN (SELECT value FROM json_each(?))
    GROUP BY i.owner_bot_id`,
};

export function ownerContacts(snapshot: WorldSnapshot, accepted: readonly string[], history: readonly Count[]) {
  const counts = new Map<string, {botId: string; count: number; historyCount: number; pluginCount: number}>();
  function add(botId: string, n: number, source: 'historyCount' | 'pluginCount') {
    if (!Object.hasOwn(snapshot.bots, botId) || !Number.isSafeInteger(n) || n <= 0) return;
    const entry = counts.get(botId) ?? { botId, count: 0, historyCount: 0, pluginCount: 0 };
    entry[source] += n;
    entry.count += n;
    counts.set(botId, entry);
  }
  for (const id of accepted) add(id, 1, 'pluginCount');
  for (const { botId, count } of history) add(botId, count, 'historyCount');
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.botId.localeCompare(b.botId));
}

// Optional on macOS. Older Node/Orca releases and incompatible schemas
// simply contribute no history. Fixed local paths only, read-only connections.
export async function localOwnerHistory(snapshot: WorldSnapshot, now: number): Promise<Count[]> {
  const history: Count[] = [];
  const dir = join(homedir(), 'Library', 'Application Support', 'Orca');
  const since = now - 30 * 86400000;
  for (const [filename, sql] of Object.entries(CONTACT_QUERIES)) {
    try {
      const sessions = filename === 'agent-session-domain.db';
      const index = sessions ? snapshot.chatIndex : snapshot.bots;
      if (!Object.keys(index).length) continue;
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(join(dir, filename), { readOnly: true });
      try {
        db.exec('PRAGMA query_only = ON; PRAGMA trusted_schema = OFF');
        const rows: Row[] = db.prepare(sql).all(since, JSON.stringify(Object.keys(index)));
        for (const { target, n } of rows) {
          if (typeof target !== 'string' || !Object.hasOwn(index, target) || typeof n !== 'number') continue;
          history.push({ botId: sessions ? snapshot.chatIndex[target] : target, count: n });
        }
      } finally { db.close(); }
    } catch { /* Missing permission, API or schema. No transcript fallback. */ }
  }
  return history;
}
