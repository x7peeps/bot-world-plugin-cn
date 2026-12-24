import { assert, test } from 'orca/testing';
import { createEmptySnapshot, type BotState } from './types.ts';
import { collectOwnerReceipts } from './owner-receipts.ts';

function fixture(){
  const s = createEmptySnapshot();
  s.initialSyncComplete = s.runtime.connected = true;
  s.bots = { a: {id:'a'} as BotState, b: {id:'b'} as BotState };
  s.chatIndex = { x: 'a', y: 'a', z: 'b', gone:'absent' };
  return s;
}

test('recent receipts never query before a complete connected snapshot', () => {
  const s = fixture();
  let calls = 0;
  const open = () => { calls++; throw Error('not available'); };
  s.initialSyncComplete = false;
  assert.deepEqual(collectOwnerReceipts(s, 10000, open), []);
  s.initialSyncComplete = true; s.runtime.connected = false;
  assert.deepEqual(collectOwnerReceipts(s, 10000, open), []);
  assert.equal(calls, 0);
});

test('only accepted desktop sends and owner comments qualify, newest per current bot wins', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const out = collectOwnerReceipts(fixture(), 10000, file => {
    const db = new DatabaseSync(':memory:');
    if (file === 'agent-session-domain.db') {
      db.exec(`CREATE TABLE agent_session_command_receipts(session_id,caller_key,method,status,accepted_at);
        INSERT INTO agent_session_command_receipts VALUES
        ('x','desktop-renderer','agentSession.send','accepted',7000),
        ('y','desktop-renderer','agentSession.send','accepted',8000),
        ('y','desktop-renderer','agentSession.send','failed',9000),
        ('x','agent-send:cli','agentSession.send','accepted',9000),
        ('x','desktop-renderer','agentSession.create','accepted',9000),
        ('x','desktop-renderer','agentSession.send','accepted',10001),
        ('z','desktop-renderer','agentSession.send','accepted',1999),
        ('gone','desktop-renderer','agentSession.send','accepted',9300),
        ('unknown','desktop-renderer','agentSession.send','accepted',9300);`);
    } else {
      db.exec(`CREATE TABLE items(uid,owner_bot_id);
        INSERT INTO items VALUES ('i','a'),('j','b');
        CREATE TABLE item_events(item_uid,kind,actor,created_at);
        INSERT INTO item_events VALUES
        ('i','commented','{"kind":"owner"}',6300),
        ('j','commented','{"kind":"owner"}',8300),
        ('i','commented','{"kind":"bot"}',9000),
        ('j','status','{"kind":"owner"}',9300);`);
    }
    return db;
  });
  assert.deepEqual(out, [{botId:'a', at:8000},{botId:'b', at:8300}]);
});

test('unavailable sources and inconsistent schema do not synthesize any visit', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  assert.deepEqual(collectOwnerReceipts(fixture(), 10000, file => {
    if (file === 'bot-items.sqlite') throw Error('unavailable');
    return new DatabaseSync(':memory:');
  }), []);
});

test('bare desktop UUID send reaches the crown without admitting bots, CLI or unknown callers', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { OwnerVisits } = await import('../shared/owner-visit.ts');
  const uuid = 'a1b2c3d4-0123-4567-89AB-0123456789ab';
  const receipts = collectOwnerReceipts(fixture(), 10000, file => {
    if (file !== 'agent-session-domain.db') throw Error('unavailable');
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE agent_session_command_receipts(session_id,caller_key,method,status,accepted_at)');
    const put = db.prepare('INSERT INTO agent_session_command_receipts VALUES(?,?,?,?,?)');
    put.run('x',uuid,'agentSession.send','accepted',7100);
    put.run('y',uuid,'agentSession.send','accepted',8100);
    for (const source of ['bot:'+uuid,'bot-chat:'+uuid,'agent-send:cli','automation',null,'',uuid+'x',uuid.replace('a','g')])
      put.run('z',source,'agentSession.send','accepted',9300);
    put.run('z',uuid,'agentSession.send','failed',9200);
    put.run('z',uuid,'agentSession.send','accepted',1900);
    put.run('z',uuid,'agentSession.create','accepted',9100);
    return db;
  });
  assert.deepEqual(receipts,[{botId:'a',at:8100}]);
  const visits=new OwnerVisits();
  for (const r of receipts) visits.record(r.botId,r.at);
  assert.deepEqual(visits.read(['b','a'],10000),{slot:1,start:8100,at:8100});
});
