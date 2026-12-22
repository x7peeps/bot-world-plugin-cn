import { assert, test } from 'orca/testing';
import { CONTACT_QUERIES, ownerContacts } from './owner-contacts.ts';
import { createEmptySnapshot, type BotState } from './types.ts';

test('owner contact counts separate local history from direct sends and ignore missing bots', () => {
  const s = createEmptySnapshot();
  s.bots = { a: { id: 'a' } as BotState, b: { id: 'b' } as BotState };
  assert.deepEqual(ownerContacts(s, ['a', 'b', 'gone'], [
    { botId: 'b', count: 2 }, { botId: 'b', count: 1 }, { botId: 'gone', count: 100 },
    { botId: 'a', count: -1 },
  ]), [
    { botId: 'b', count: 4, historyCount: 3, pluginCount: 1 },
    { botId: 'a', count: 1, historyCount: 0, pluginCount: 1 },
  ]);
});

test('metadata queries exclude automated mail, command failures, status changes and expired events', async () => {
  let sqlite: typeof import('node:sqlite');
  try { sqlite = await import('node:sqlite'); } catch { return; }
  const db = new sqlite.DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE agent_session_command_receipts(session_id,caller_key,method,status,accepted_at);
      INSERT INTO agent_session_command_receipts VALUES
        ('a','desktop-renderer','agentSession.send','accepted',10),
        ('a','agent-send:cli','agentSession.send','accepted',10),
        ('a','desktop-renderer','agentSession.send','failed',10),
        ('a','desktop-renderer','agentSession.send','accepted',1),
        ('b','desktop-renderer','agentSession.send','accepted',10);
      CREATE TABLE items(uid,owner_bot_id);
      INSERT INTO items VALUES('i','a');
      CREATE TABLE item_events(item_uid,kind,actor,created_at);
      INSERT INTO item_events VALUES
        ('i','commented','{"kind":"owner"}',10),
        ('i','commented','{"kind":"bot"}',10),
        ('i','status','{"kind":"owner"}',10),
        ('i','commented','{"kind":"owner"}',1);`);
    for (const sql of Object.values(CONTACT_QUERIES)) {
      const rows = db.prepare(sql).all(5, '["a"]');
      assert.equal(rows.length, 1);
      assert.equal(rows[0].target, 'a');
      assert.equal(rows[0].n, 1);
    }
  } finally { db.close(); }
});
