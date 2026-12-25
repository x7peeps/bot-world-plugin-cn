import {mkdtempSync,mkdirSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import { applyBotList } from './normalize.ts';
import { formatEventSummaries } from './events.ts';
import { compactKeyframeSnapshot } from './timeline.ts';
import { DESK_KEEPSAKE_STORAGE_KEY } from './desk-keepsakes.ts';
import { assert, describe, mockHost, mountWorker, test } from 'orca/testing';
import type { OrcaClient } from './orca-cli.ts';
import { type WorldSnapshot, createEmptySnapshot } from './types.ts';
import * as main from './worker.ts';
import { BotWorldWorkerController, MAX_IPC_PAYLOAD_BYTES } from './worker.ts';

function createMockClient(): { client: OrcaClient; setWorkingTitle: (t: string) => void } {
  let workingTitle = '시크릿 점검 ' + 'AKIA' + 'IOSFODNN7EXAMPLE';
  let seq = 1;
  const client: OrcaClient = {
    isStopped: () => false,
    status: async () => ({
      ok: true,
      result: {
        runtime: {
          state: 'ready',
          reachable: true,
          runtimeId: 'rt-test',
          appVersion: '1.4.267',
        },
      },
    }),
    botList: async () => ({
      ok: true,
      result: {
        bots: [
          {
            id: 'bot-sec',
            name: '보안',
            agent: 'claude',
            paused: false,
            specialty: '인증·보안',
          },
        ],
      },
    }),
    botChats: async () => ({
      ok: true,
      result: {
        bot: '보안',
        chats: [{ id: 'chat-1', title: 'Home', home: true, lastActivityAt: 1000 }],
      },
    }),
    botItemList: async () => ({
      ok: true,
      result: {
        botId: 'bot-sec',
        botName: '보안',
        items: [
          {
            uid: 'item-1',
            number: 3,
            title: workingTitle,
            status: 'in_progress',
            version: 1,
          },
        ],
      },
    }),
    worktreePs: async () => ({
      ok: true,
      result: {
        worktrees: [
          {
            worktreeId: 'wt-1',
            bot: '보안',
            botHome: true,
            agents: [
              {
                address: 'orca_session_id:chat-1',
                paneKey: 'structured-agent-session-chat-1',
                state: 'working',
                toolName: 'run_command',
                taskTitle: workingTitle,
              },
            ],
          },
        ],
      },
    }),
    orchestrationInbox: async () => ({
      ok: true,
      result: {
        messages: [
          {
            id: `m-${seq}`,
            sequence: seq++,
            type: 'status',
            from_handle: 'orca_session_id:chat-1',
            to_handle: 'orca:items',
            subject: '진행 보고 alice@example.com',
            body: 'Bearer ' + 'eyJhbGci' + 'OiJIUzI1NiIsInR5cCI6IkpXVCJ9',
          },
        ],
      },
    }),
    orchestrationWorkerList: async () => ({
      ok: true,
      result: { workers: [] },
    }),
    orchestrationRunList: async () => ({
      ok: true,
      result: { runs: [] },
    }),
    automationsList: async () => ({
      ok: true,
      result: { automations: [] },
    }),
    automationsRuns: async () => ({
      ok: true,
      result: { runs: [] },
    }),
  };

  return {
    client,
    setWorkingTitle: (t: string) => {
      workingTitle = t;
    },
  };
}

describe('BotWorld worker lifecycle & panel requests', () => {
  test('keeps full scrubbed bot names in live snapshots, replay and join events', () => {
    const snap = createEmptySnapshot();
    const prefix = '国际化工作台👩🏽‍💻'.repeat(17);
    const name = prefix + ' alice@example.com 审查员';
    const clean = prefix + ' [REDACTED_PII] 审查员';
    applyBotList(snap, { ok: true, result: { bots: [{ id: 'review', name }] } });
    const ui = main.prepareSnapshotForUi(snap, false, 'zh-CN');
    assert.equal(ui.bots.review.name, clean);
    assert.equal(compactKeyframeSnapshot(ui).bots.review.name, clean);
    const [joined] = formatEventSummaries(
      { kind: 'BotJoined', botId: 'review', botName: name, specialty: '' }, 1, 'zh-CN'
    );
    assert.ok(joined.includes(clean));
  });

  test('activates via mountWorker, validates inputs, updates storage & statusBar, and scrubs secrets', async () => {
    const host = mockHost({
      settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 },
    });
    const worker = await mountWorker(main, { host });

    const initial = await worker.request('botWorld.getState');
    assert.equal(initial.activeTheme, 'startup_office');
    assert.equal(initial.redactMode, false);

    // Valid theme change
    const themeRes = await worker.request('botWorld.setTheme', { themeId: 'corporate_office' });
    assert.equal(themeRes.themeId, 'corporate_office');

    // Invalid theme rejected with invalid_params
    await assert.rejects(
      () => worker.request('botWorld.setTheme', { themeId: '../../etc/passwd' }),
      (err: unknown) => (err as { code?: string })?.code === 'invalid_params'
    );

    // Valid redact mode change
    const redactRes = await worker.request('botWorld.setRedactMode', { redactMode: true });
    assert.equal(redactRes.redactMode, true);

    // Valid appearance change
    const appRes = await worker.request('botWorld.setBotAppearance', {
      botId: 'bot-sec',
      characterId: 'cve',
    });
    assert.deepEqual(appRes.botAppearances, { 'bot-sec': 'cve' });

    // Reject worker_helper or __proto__ in appearance change
    await assert.rejects(
      () =>
        worker.request('botWorld.setBotAppearance', {
          botId: 'bot-sec',
          characterId: 'worker_helper',
        }),
      (err: unknown) => (err as { code?: string })?.code === 'invalid_params'
    );
    await assert.rejects(
      () =>
        worker.request('botWorld.setBotAppearance', {
          botId: '__proto__',
          characterId: 'cve',
        }),
      (err: unknown) => (err as { code?: string })?.code === 'invalid_params'
    );

    const saved = host.data().storage['botWorld.prefs'] as {
      activeTheme: string;
      redactMode: boolean;
      botAppearances: Record<string, string>;
    };
    assert.equal(saved.activeTheme, 'corporate_office');
    assert.equal(saved.redactMode, true);
    assert.equal(saved.botAppearances['bot-sec'], 'cve');

    assert.ok(worker.posts.some((p) => p.event === 'botWorld.stateUpdated'));
    assert.deepEqual(worker.refusals, []);
    await worker.deactivate();
  });

  test('worker persists a role keepsake across work changes, preferences and remount', async () => {
    const host = mockHost({ settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 } });
    const { client, setWorkingTitle } = createMockClient();
    let ctrl: BotWorldWorkerController;
    const launch = () => mountWorker({
      default: async (orca) => {
        ctrl = new BotWorldWorkerController(orca,client);
        await ctrl.init({ disableAutoLoop: true });
        await ctrl.runPollTick(true);
      },
      deactivate: async () => ctrl.dispose(),
    },{host});
    setWorkingTitle('安全情报检索');
    const first=await launch();
    const a=await first.request('botWorld.getState');
    const award=a.deskKeepsakes?.['bot-sec'];
    try {
      assert.ok(award==='lens'||award==='notes',`unexpected keepsake ${award}`);
      assert.deepEqual(host.data().storage[DESK_KEEPSAKE_STORAGE_KEY],{'bot-sec':award});
      setWorkingTitle('视频剪辑');
      await first.request('botWorld.setBotAppearance',{botId:'bot-sec',characterId:'iac'});
      const after=await first.request('botWorld.getState');
      assert.equal(after.deskKeepsakes?.['bot-sec'],award);
    } finally { await first.deactivate(); }
    const restarted=await launch();
    try {
      const b=await restarted.request('botWorld.getState');
      assert.equal(b.deskKeepsakes?.['bot-sec'],award);
      assert.equal(b.botAppearances['bot-sec'],'iac');
    } finally { await restarted.deactivate(); }
  });

  test('the release board and static movie props share their settings with the private and read-only scenes',async()=>{
    const host=mockHost({settings:{defaultTheme:'startup_office',showVersionBoard:true,packageVersion:'6.6.6'}});
    let controller:BotWorldWorkerController|undefined,api:Parameters<NonNullable<typeof main.default>>[0];
    const w=await mountWorker({default:async orca=>{
      api=orca;
      controller=new BotWorldWorkerController(orca,createMockClient().client);
      await controller.init({disableAutoLoop:true});
    },deactivate:()=>controller?.dispose()},{host});
    try{
      const board={runningVersion:'1.7.34',changes:['advisorGestures','versionBoard','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports','coworkerRoleNames','movieLightboxControls','ownerVoiceDefault','captureResolution','stableCaptureLink','movieImageOnly','rhythmPractice','photoCorner','officeLayout','ledStudio','mapLivePolish','liveConfiguration','cleanBotLabels','displayStock','directStockroom','freeFloorPlacement','studioRugRepair','studioOcclusion','compactLiveConfig','captureLayoutSync','captureLayoutRestore','captureOfficeSelection','preciseFloorPlacement','liveAutoEntry','roomPlay','helperTransfers','approvedLongReports','publicOriginals','twoLineLyrics','visitorPoll','localCatalog','voiceThanksV3','guestProgression','ownerAvatarReplies','deliveryCardBatches','nasStudioAlbum','streamGeneration','ownerStateQuestions','remainingDecor','movingTree','privateAlbumRecovery','spriteRecovery','guestGathering','guestReadableNames','guestSelfWalk','eventCountCompat','guestChatMoments','noIdleGuides','protectedLiveLayout','layoutSaveRecovery','sharedDeskOrnaments','ornamentStockroom','treeStockroom','albumCover'],currentChanges:['protectedLiveLayout','layoutSaveRecovery','sharedDeskOrnaments','ornamentStockroom','treeStockroom','albumCover']};
      assert.deepEqual((await w.request('botWorld.getState')).versionBoard,board);
      assert.deepEqual((await w.request('botWorld.liveOfficeScene')).scene.versionBoard,board);
      assert.equal((await w.request('botWorld.getState')).showMovieBillboards,true);
      await api!.settings.set('showVersionBoard',false);
      await api!.settings.set('showMovieBillboards',false);
      await new Promise(r=>setTimeout(r,25));
      const state=await w.request('botWorld.getState'),capture=await w.request('botWorld.liveOfficeScene');
      assert.equal(state.versionBoard,null);
      assert.equal(state.showMovieBillboards,false);
      assert.equal(capture.scene.versionBoard,undefined);
      assert.equal(capture.scene.showMovieBillboards,false);
    }finally{await w.deactivate();}
  });

  test('a capture-first queue promotion publishes one ordinary-office state update',async()=>{
    const address='http://127.0.0.1:21891/artifact-previews';
    const host=mockHost({settings:{defaultTheme:'startup_office',redactMode:false,
      deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:address}});
    const {client}=createMockClient();
    const priorList=client.botList;
    client.botList=async()=>{
      const list=await priorList();
      const bots=(list.result as {bots:unknown[]}).bots;
      return {...list,result:{bots:[...bots,{id:'bot-doc',name:'문서',agent:'codex',paused:false,specialty:'문서'}]}};
    };
    let ctrl!:BotWorldWorkerController,at=Date.now(),cursor=0,fetches=0;
    let events:unknown[]=[];
    const notices:(string|null)[]=[];
    const w=await mountWorker({default:async orca=>{
      const panels={...orca.panels,post:(name:string,body:unknown)=>{
        if(name==='botWorld.stateUpdated')notices.push((body as {deliveryPreview?:{botId:string}})?.deliveryPreview?.botId??null);
        return orca.panels.post(name as never,body as never);
      }};
      const original=globalThis.fetch;
      globalThis.fetch=async (url)=>{
        assert.equal(url,address);fetches++;
        return new Response(JSON.stringify({source:'registered-deliverables-v1',runtimeId:'rt-test',epoch:'fixture',cursor,events}),
          {headers:{'Content-Type':'application/json'}});
      };
      try{ctrl=new BotWorldWorkerController({...orca,panels} as typeof orca,client,{nowMs:()=>at});}
      finally{globalThis.fetch=original;}
      await ctrl.init({disableAutoLoop:true});
      await ctrl.runPollTick(true);
    },deactivate:()=>ctrl.dispose()},{host});
    const flush=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
    try{
      assert.equal((await w.request('botWorld.getState')).deliveryPreview,null);await flush();
      at+=3150;cursor=2;
      events=[{seq:1,at,eventId:'first',botId:'bot-sec',kind:'image',scope:'type'},
        {seq:2,at,eventId:'second',botId:'bot-doc',kind:'report',scope:'public',reportApproved:true,
          report:{category:'report',title:'已审简报',lines:['整理完成。']}}];
      await w.request('botWorld.liveOfficeScene');await flush();
      const first=(await w.request('botWorld.getState')).deliveryPreview;
      assert.equal(first?.botId,'bot-sec');assert.equal(notices.at(-1),'bot-sec');
      notices.length=0;at=first.until;
      const publicFirst=(await w.request('botWorld.liveOfficeScene')).scene.deliveryPreview;
      assert.equal(publicFirst?.kind,'report');assert.equal(publicFirst?.until,at+8000);
      assert.doesNotMatch(JSON.stringify(publicFirst),/bot-doc/);
      await flush();assert.deepEqual(notices,['bot-doc']);
      assert.equal((await w.request('botWorld.getState')).deliveryPreview?.botId,'bot-doc');await flush();
      assert.deepEqual(notices,['bot-doc']);assert.equal(fetches,3);
    }finally{await w.deactivate();}
  });

  test('controller polls mock CLI, scrubs secrets before storage & UI, and respects redactMode', async () => {
    const host = mockHost({
      settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 },
    });
    const { client } = createMockClient();
    let controller: BotWorldWorkerController | null = null;

    const worker = await mountWorker(
      {
        default: async (orca) => {
          controller = new BotWorldWorkerController(orca, client);
          await controller.init({ disableAutoLoop: true });
          await controller.runPollTick(true);
        },
        deactivate: async () => {
          controller?.dispose();
        },
      },
      { host }
    );

    const state = await worker.request('botWorld.getState');
    const bot = state.snapshot.bots['bot-sec'];
    assert.ok(bot !== undefined);
    assert.ok(!JSON.stringify(state).includes('AKIA' + 'IOSFODNN7EXAMPLE'));
    assert.ok(!JSON.stringify(state).includes('alice@example.com'));
    assert.ok(!JSON.stringify(state).includes('eyJhbGci' + 'Oi'));
    assert.ok(bot.currentTaskTitle?.includes('[REDACTED_TOKEN]'));

    // Storage must also have zero raw secrets
    const serializedStorage = JSON.stringify(host.data().storage);
    assert.ok(!serializedStorage.includes('AKIA' + 'IOSFODNN7EXAMPLE'));
    assert.ok(!serializedStorage.includes('alice@example.com'));

    // Toggle redact mode ON -> hides task, tool, and message subjects/bodies (default English locale)
    await worker.request('botWorld.setRedactMode', { redactMode: true });
    const redacted = await worker.request('botWorld.getState', { locale: 'en-US' });
    assert.equal(redacted.locale, 'en');
    assert.equal(redacted.redactMode, true);
    assert.equal(redacted.snapshot.bots['bot-sec'].currentTool, null);
    assert.equal(redacted.snapshot.bots['bot-sec'].currentTaskTitle, '보안 · Working');
    assert.equal(redacted.snapshot.recentMessages[0].subject, '');

    // StatusBar calls occurred without leaking bot name when redacted
    const statusCalls = host.callsOf('statusBar.update') as Array<{ text: string; tooltip: string }>;
    const lastStatus = statusCalls[statusCalls.length - 1];
    assert.ok(lastStatus.text.includes('Redacted'));
    assert.ok(!lastStatus.text.includes('보안'));
    assert.ok(!lastStatus.tooltip.includes('보안'));

    // Switching to Korean via host locale updates payload & statusBar to Korean
    const redactedKo = await worker.request('botWorld.getState', { locale: 'ko-KR' });
    assert.equal(redactedKo.locale, 'ko');
    assert.equal(redactedKo.snapshot.bots['bot-sec'].currentTaskTitle, '보안 · 작업 중');
    const koStatusCalls = host.callsOf('statusBar.update') as Array<{ text: string; tooltip: string }>;
    const lastKoStatus = koStatusCalls[koStatusCalls.length - 1];
    assert.ok(lastKoStatus.text.includes('가림'));
    assert.ok(!lastKoStatus.text.includes('보안'));

    await worker.deactivate();
  });

  test('F-01/F-02/F-03/F-06/F-07 regression: settings override, ev.event redaction, <=220 KiB payload, serialized polling, and non-blocking init', async () => {
    const host = mockHost({
      settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 },
    });
    let inFlight = 0;
    let maxInFlight = 0;
    let seq = 1;
    let taskLabel = '초기 작업 secret@example.com';

    const client: OrcaClient = {
      isStopped: () => false,
      status: async () => {
        inFlight++;
        if (inFlight > maxInFlight) maxInFlight = inFlight;
        await new Promise((r) => setTimeout(r, 20));
        inFlight--;
        return {
          ok: true,
          result: { runtime: { state: 'ready', reachable: true, runtimeId: 'rt-reg' } },
        };
      },
      botList: async () => ({
        ok: true,
        result: {
          bots: [{ id: 'b1', name: '보안', agent: 'claude', paused: false, specialty: '비밀 감사' }],
        },
      }),
      botChats: async () => ({
        ok: true,
        result: { bot: '보안', chats: [{ id: 'c1', title: 'Home', home: true, lastActivityAt: 1000 }] },
      }),
      botItemList: async () => ({
        ok: true,
        result: {
          botId: 'b1',
          botName: '보안',
          items: [{ uid: 'i1', number: 5, title: taskLabel, status: 'in_progress', version: 1 }],
        },
      }),
      worktreePs: async () => ({
        ok: true,
        result: {
          worktrees: [
            {
              worktreeId: 'wt-1',
              bot: '보안',
              botHome: true,
              agents: [
                {
                  address: 'orca_session_id:c1',
                  paneKey: 'structured-agent-session-c1',
                  state: 'working',
                  toolName: 'run_command',
                  taskTitle: taskLabel,
                },
              ],
            },
          ],
        },
      }),
      orchestrationInbox: async () => ({
        ok: true,
        result: {
          messages: [
            {
              id: `msg-${seq}`,
              sequence: seq++,
              type: 'handoff',
              from_handle: 'external:user@secret.com',
              to_handle: 'orca_session_id:c1',
              subject: '민감 제목 CONFIDENTIAL_PROJ',
              body: 'A'.repeat(20_000),
            },
          ],
        },
      }),
      orchestrationWorkerList: async () => ({
        ok: true,
        result: {
          workers: [
            {
              dispatchId: 'w-1',
              runId: 'r-1',
              workerState: 'ready',
              dispatchStatus: 'dispatched',
              terminalState: 'attached',
              agentTerminalHandle: 'term_w1',
              projection: {
                provider: { id: 'claude', model: 'claude-sonnet-secret' },
                liveness: { verdict: 'live', observedAt: 1000 },
                stage: { activity: 'working' },
              },
            },
          ],
        },
      }),
      orchestrationRunList: async () => ({ ok: true, result: { runs: [] } }),
      automationsList: async () => ({ ok: true, result: { automations: [] } }),
      automationsRuns: async () => ({ ok: true, result: { runs: [] } }),
    };

    let controller!: BotWorldWorkerController;
    let workerOrca!: Parameters<NonNullable<typeof main.default>>[0];
    const worker = await mountWorker(
      {
        default: async (orca) => {
          workerOrca = orca;
          controller = new BotWorldWorkerController(orca, client);
          const t0 = performance.now();
          await controller.init(); // F-07: must return immediately without awaiting slow CLI poll
          const elapsed = performance.now() - t0;
          assert.ok(elapsed < 100, `Expected non-blocking init(), took ${elapsed}ms`);
        },
        deactivate: async () => {
          controller.dispose();
        },
      },
      { host }
    );

    try {
      // Wait for async first poll to complete and emit stateUpdated
      await new Promise((r) => setTimeout(r, 80));
      assert.ok(worker.posts.some((p) => p.event === 'botWorld.stateUpdated'));

      // Second tick generates events (Handoff, ToolChanged, etc.)
      taskLabel = '변경된 민감 작업 SECRET_TASK_99';
      await Promise.all([controller.runPollTick(true), controller.runPollTick(true)]);
      assert.equal(maxInFlight, 1, 'F-06: concurrent runPollTick must be serialized');

      // F-01: UI override -> Orca settings explicit change overrides UI override
      await worker.request('botWorld.setRedactMode', { redactMode: false });
      await workerOrca.settings.set('defaultTheme', 'corporate_office');
      await workerOrca.settings.set('redactMode', true);
      await new Promise((r) => setTimeout(r, 25));
      const afterSettings = await worker.request('botWorld.getState');
      assert.equal(afterSettings.redactMode, true);
      assert.equal(afterSettings.activeTheme, 'corporate_office');

      // F-02: redactMode masks ev.event fields and metadata
      const payloadJson = JSON.stringify(afterSettings);
      assert.ok(!payloadJson.includes('CONFIDENTIAL_PROJ'));
      assert.ok(!payloadJson.includes('SECRET_TASK_99'));
      assert.ok(!payloadJson.includes('claude-sonnet-secret'));
      assert.ok(!payloadJson.includes('user@secret.com'));
      assert.equal(afterSettings.snapshot.bots['b1'].agent, 'Private');
      assert.equal(afterSettings.snapshot.workers['w-1'].provider, 'Worker #1');
      assert.equal(afterSettings.snapshot.workers['w-1'].model, null);

      // botAppearances 256 cap
      for (let i = 0; i < 256; i++) {
        await worker.request('botWorld.setBotAppearance', {
          botId: `cap-bot-${i}`,
          characterId: 'ddochi',
        });
      }
      await assert.rejects(
        () =>
          worker.request('botWorld.setBotAppearance', {
            botId: 'cap-bot-overflow',
            characterId: 'ddochi',
          }),
        (err: unknown) => (err as { code?: string })?.code === 'invalid_params'
      );

      // F-03: total serialized payload strictly <= 220 KiB even with huge timeline & messages
      const rawAccess = controller as unknown as {
        session: { snapshot: WorldSnapshot };
      };
      for (let i = 0; i < 40; i++) {
        rawAccess.session.snapshot.recentMessages.push({
          id: `huge-${i}`,
          sequence: 100 + i,
          msgType: 'status',
          fromHandle: 'b1',
          toHandle: 'orca:items',
          runId: null,
          subject: 'S'.repeat(400),
          body: 'B'.repeat(15_000),
          createdAt: null,
          threadId: null,
          payload: 'P'.repeat(15_000),
        });
      }
      const boundedPayload = controller.buildStatePayload();
      const bytes = new TextEncoder().encode(JSON.stringify(boundedPayload)).byteLength;
      assert.ok(bytes <= MAX_IPC_PAYLOAD_BYTES, `Payload ${bytes} exceeded ${MAX_IPC_PAYLOAD_BYTES}`);

      // F-06: scheduled poll recovers even if persistTimeline throws, and idle ticks skip storage writes
      let throwOnce = true;
      let timelineWriteCount = 0;
      const freshHost = mockHost({
        settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 },
      });
      const staticClient: OrcaClient = {
        ...client,
        orchestrationInbox: async () => ({
          ok: true,
          result: { messages: [] },
        }),
      };
      let recoveryCtrl!: BotWorldWorkerController;
      const recoveryWorker = await mountWorker(
        {
          default: async (orca) => {
            const wrappedOrca = {
              ...orca,
              storage: {
                ...orca.storage,
                set: async (key: string, val: Parameters<typeof orca.storage.set>[1]) => {
                  if (key === 'botWorld.timeline') {
                    timelineWriteCount++;
                    if (throwOnce) {
                      throwOnce = false;
                      throw new Error('simulated disk error');
                    }
                  }
                  return orca.storage.set(key, val);
                },
              },
            } as typeof orca;
            recoveryCtrl = new BotWorldWorkerController(wrappedOrca, staticClient);
            await recoveryCtrl.init({ disableAutoLoop: true });
          },
          deactivate: async () => {
            recoveryCtrl.dispose();
          },
        },
        { host: freshHost }
      );
      try {
        // First poll records initial keyframe -> persistTimeline throws -> pollTimer must still be scheduled
        const internal = recoveryCtrl as unknown as {
          executeScheduledPoll: () => Promise<void>;
          pollTimer: ReturnType<typeof setTimeout> | null;
        };
        await internal.executeScheduledPoll();
        assert.ok(internal.pollTimer !== null, 'F-06: pollTimer must be rescheduled after exception');
        assert.equal(timelineWriteCount, 1);

        // Next idle poll without new events or 30s keyframe skips persistTimeline write
        await recoveryCtrl.runPollTick(false);
        assert.equal(timelineWriteCount, 1);
      } finally {
        await recoveryWorker.deactivate();
      }
    } finally {
      await worker.deactivate();
    }
  });

  test('large-fleet (45+ bots) payload stays within MAX_IPC_PAYLOAD_BYTES', async () => {
    const host = mockHost({
      settings: { defaultTheme: 'startup_office', redactMode: false, pollIntervalSec: 5 },
    });
    const { client } = createMockClient();
    let controller!: BotWorldWorkerController;

    const worker = await mountWorker(
      {
        default: async (orca) => {
          controller = new BotWorldWorkerController(orca, client);
          await controller.init({ disableAutoLoop: true });
        },
        deactivate: async () => {
          controller.dispose();
        },
      },
      { host }
    );

    try {
      const internal = controller as unknown as {
        session: { snapshot: WorldSnapshot };
      };
      const snap = createEmptySnapshot();
      snap.runtime.connected = true;
      snap.runtime.reachable = true;
      for (let i = 0; i < 48; i++) {
        const id = `fleet-bot-${i}`;
        snap.botOrder.push(id);
        snap.bots[id] = {
          id,
          name: `Custom Bot ${i}`,
          agent: 'claude',
          paused: false,
          specialty: 'S'.repeat(300),
          status: { kind: 'Working', tool: 'run_command' },
          currentTaskTitle: `Long running task title ${i} ` + 'T'.repeat(250),
          currentTool: 'run_command',
          lastActivityAt: 1_700_000_000_000 + i,
          homeChatId: `chat-${i}`,
          needsYouCount: 0,
          activeWorkerCount: 1,
        };
        snap.chatIndex[`chat-${i}`] = id;
        snap.runBotIndex[`run-${i}`] = id;
        snap.items[`done-item-${i}`] = {
          uid: `done-item-${i}`,
          number: i + 1,
          ownerBotId: id,
          ownerBotName: `Custom Bot ${i}`,
          title: 'Completed item ' + 'X'.repeat(250),
          status: 'done',
          version: 1,
          lastEventId: null,
          questionPrompt: null,
          optionsCount: 0,
          updatedAt: 1_700_000_000_000,
        };
        snap.items[`open-item-${i}`] = {
          uid: `open-item-${i}`,
          number: 100 + i,
          ownerBotId: id,
          ownerBotName: `Custom Bot ${i}`,
          title: 'Open item ' + 'Y'.repeat(250),
          status: 'in_progress',
          version: 1,
          lastEventId: null,
          questionPrompt: 'Q'.repeat(300),
          optionsCount: 2,
          updatedAt: 1_700_000_000_000,
        };
        snap.recentMessages.push({
          id: `msg-fleet-${i}`,
          sequence: i + 1,
          msgType: 'status',
          fromHandle: id,
          toHandle: 'orca:items',
          runId: `run-${i}`,
          subject: 'Subject ' + 'M'.repeat(200),
          body: 'Body ' + 'B'.repeat(4000),
          createdAt: '2026-11-21T10:00:00Z',
          threadId: null,
          payload: null,
        });
      }
      internal.session.snapshot = snap;

      const payload = controller.buildStatePayload();
      const bytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
      assert.ok(
        bytes <= MAX_IPC_PAYLOAD_BYTES,
        `48-bot payload ${bytes} exceeded MAX_IPC_PAYLOAD_BYTES (${MAX_IPC_PAYLOAD_BYTES})`
      );
      assert.equal(Object.keys(payload.snapshot.bots).length, 48);
    } finally {
      await worker.deactivate();
    }
  });
});

test('owner contacts exclude generic orca:items status mail and include only direct acceptance', async () => {
  const { client } = createMockClient();
  const calls: string[] = [];
  const host = mockHost({ settings: { allowQuickSend: true, redactMode: false } });
  let controller: BotWorldWorkerController | undefined;
  const worker = await mountWorker({
    default: async (orca) => {
      controller = new BotWorldWorkerController(orca, client, {
        quickSend: async (session, body) => {
          calls.push(session + '=' + body);
          return { ok: true, result: {} };
        },
      });
      await controller.init({ disableAutoLoop: true });
      await controller.runPollTick(true);
    },
    deactivate: async () => controller?.dispose(),
  }, { host });
  try {
    const brief = { botIds: ['bot-sec'], message: 'draft', confirmed: true as const };
    const rpc = 'botWorld.sendConfirmedBrief';
    const state = await worker.request('botWorld.getState');
    assert.deepEqual(state.ownerContacts, []);
    await assert.rejects(() => worker.request(rpc, { ...brief, confirmed: false as unknown as true }));
    await assert.rejects(() => worker.request(rpc, { ...brief, botIds: ['bot-sec', 'missing'] }));
    await assert.rejects(() => worker.request(rpc, { ...brief, botIds: ['bot-sec', 'bot-sec'] }));
    await assert.rejects(() => worker.request(rpc, { ...brief, message: ' ' }));
    assert.deepEqual(calls, []);
    assert.deepEqual(await worker.request(rpc, brief), { accepted: ['bot-sec'], unconfirmed: [] });
    assert.deepEqual(await worker.request(rpc, brief), { accepted: [], unconfirmed: ['bot-sec'] });
    assert.deepEqual((await worker.request('botWorld.getState')).ownerContacts, [{ botId: 'bot-sec', count: 1, historyCount: 0, pluginCount: 1 }]);
    await worker.request('botWorld.setRedactMode', { redactMode: true });
    assert.deepEqual((await worker.request('botWorld.getState')).ownerContacts, []);
    await assert.rejects(() => worker.request(rpc, brief));
    assert.deepEqual(calls, ['orca_session_id:chat-1=draft']);
  } finally { await worker.deactivate(); }
});


test('delivery RPC requires the pinned local runtime, active roster and privacy off; restart invalidates file handles',async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'bw-worker-delivery-')));
  try{
    const home=join(root,'bot-1'),dir=join(home,'deliveries');
    mkdirSync(dir,{recursive:true,mode:0o700});
    writeFileSync(join(home,'bot.json'),JSON.stringify({id:'bot-sec',name:'보안'}));
    writeFileSync(join(dir,'synth.txt'),'Synthetic output');
    const {client}=createMockClient();
    let now=Date.now(),hostRuntime='not-local';
    client.botListLocal=async()=>({ok:true,_meta:{runtimeId:hostRuntime},result:{bots:[{id:'bot-sec',name:'보안'}]}});
    const host=mockHost({settings:{redactMode:false}});
    let ctrl:BotWorldWorkerController;
    const launch=()=>mountWorker({
      default:async orca=>{
        ctrl=new BotWorldWorkerController(orca,client,{testDeliveryRoot:root,nowMs:()=>now});
        await ctrl.init({disableAutoLoop:true});
        await ctrl.runPollTick(true);
      },
      deactivate:()=>ctrl.dispose(),
    },{host});
    let worker=await launch();
    assert.deepEqual(await worker.request('botWorld.deliveryCatalog'),[]);
    hostRuntime='rt-test';now+=50_000;
    assert.deepEqual(await worker.request('botWorld.deliveryCatalog'),['bot-sec']);
    const [entry]=await worker.request('botWorld.deliveryList',{botId:'bot-sec'});
    assert.ok(entry);
    const token=entry.token;
    assert.equal((await worker.request('botWorld.deliveryPart',{botId:'bot-sec',token,offset:0}))?.done,true);
    await worker.request('botWorld.setRedactMode',{redactMode:true});
    assert.deepEqual(await worker.request('botWorld.deliveryCatalog'),[]);
    assert.equal(await worker.request('botWorld.deliveryPart',{botId:'bot-sec',token,offset:0}),null);
    await worker.request('botWorld.setRedactMode',{redactMode:false});
    const [reopened]=await worker.request('botWorld.deliveryList',{botId:'bot-sec'});
    await worker.deactivate();
    worker=await launch();
    assert.equal(await worker.request('botWorld.deliveryPart',{botId:'bot-sec',token:reopened.token,offset:0}),null);
    await worker.deactivate();
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('reaction arm reports private blockers without starting a bridge or losing its trusted owning panel',async()=>{
 const host=mockHost({settings:{defaultTheme:'startup_office',localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:21993/danmu'}});
 const {client}=createMockClient();
 let controller!:BotWorldWorkerController,handler!:Function;
 let calls=0,phase:'stopped'|'ready'|'closing'='stopped';
 const {LocalReactionChannel}=await import('./local-reaction-channel.ts');
 const worker=await mountWorker({default:async(orca)=>{
   const panels={...orca.panels,handle:(name:string,fn:Function)=>{
     if(name==='botWorld.localRoomReaction')handler=fn;
     return orca.panels.handle(name as never,fn as never);
   }};
   controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
   Object.assign(controller,{localReactions:new LocalReactionChannel(async()=>{calls++;return new Response(null,{status:503});})});
   await controller.init({disableAutoLoop:true});
  },deactivate:()=>controller.dispose()},{host});
 const signal=new AbortController();
 const ctx=(id:string,contributionId='bot-world-stage',surface='editor')=>({panel:{id,contributionId,surface},signal:signal.signal});
 const command={op:'arm',confirmLive:true};
 const internal=controller as unknown as {companionTakeover:boolean;captureRehearsal:boolean;prefs:{activeTheme:string;redactMode:boolean;viewMode:string}};
 try{
   const blocked=(armBlock:string)=>({status:{configured:true,armed:false,mode:'off'},reaction:null,armBlock});
   const x=ctx('origin'),other=ctx('other');
   Object.assign(controller,{capturePanelId:'origin',captureOutput:{status:()=>({phase}),dispose(){}}});
   assert.deepEqual(await handler({op:'status'},x),blocked('capture-not-ready'));
   assert.deepEqual(await handler(command,x),blocked('capture-not-ready'));
   phase='ready';
   assert.deepEqual(await handler(command,other),blocked('different-capture-owner'));
   assert.equal(await handler(command,ctx('origin','not-bot-world')),null);
   assert.equal(await handler({op:'arm',confirmLive:false},x),null);
   internal.captureRehearsal=true;
   assert.deepEqual(await handler(command,x),blocked('rehearsal'));
   internal.captureRehearsal=false;internal.companionTakeover=true;
   assert.deepEqual(await handler(command,x),blocked('takeover'));
   internal.companionTakeover=false;internal.prefs.viewMode='pet';
   assert.deepEqual(await handler(command,x),blocked('office-required'));
   internal.prefs.viewMode='office';internal.prefs.activeTheme='cozy_cafe';
   assert.deepEqual(await handler(command,x),blocked('office-required'));
   internal.prefs.activeTheme='startup_office';internal.prefs.redactMode=true;
   assert.deepEqual(await handler(command,x),blocked('office-required'));
   assert.equal(calls,0);
   internal.prefs.redactMode=false;
   assert.equal((await handler({op:'status'},x)).status.armed,false);
   assert.equal(calls,0);
   assert.deepEqual((await handler(command,x)).status,{mode:'waiting',armed:true,configured:true});
   assert.equal(calls,1);
   assert.deepEqual(await handler({op:'status'},other),blocked('different-capture-owner'));
   assert.deepEqual((await handler({op:'pause'},x)).status,{mode:'off',armed:false,configured:true});
   signal.abort();
   assert.equal(await handler(command,x),null);
 }finally{await worker.deactivate();}
});

test('owner voice worker keeps preparation on the owning room and excludes off-air preview from ready capture',async()=>{
 const host=mockHost();const {client}=createMockClient();let controller!:BotWorldWorkerController,handler!:Function;
 const requested:unknown[]=[];let phase:'stopped'|'ready'|'closing'='stopped',authorizedAt=1770010200000;
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{
   if(name==='botWorld.ownerVoice')handler=fn;
   return orca.panels.handle(name as never,fn as never);
  }};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
  await controller.init({disableAutoLoop:true});
  Object.assign(controller,{capturePanelId:'room-owner',captureOutput:{status:()=>({phase}),dispose(){}},
   localReactions:{status:()=>({armed:phase==='ready',mode:phase==='ready'?'live':'off'}),setDurablePublicGuests(){},setRememberedGuestHidden(){},dispose(){},
     voiceOffer:(owner:string,at:number)=>owner==='room-owner'&&at===authorizedAt?{at,kind:'answer',answer:'Safe synthetic response.'}:null,
     consumeVoiceOffer:()=>{authorizedAt=0;}},
   roomOwnerVoice:{configured:true,prepare:(owner:string,line:{kind:'manual'|'answer'},allow:(kind:string)=>boolean)=>{
    if(!allow(line.kind))return {status:'silent'};
    requested.push({owner,line});return {status:'prepared',offer:line};
   },dispose(){}}});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(id:string,contributionId='bot-world-stage')=>({panel:{id,contributionId,surface:'editor'},signal:new AbortController().signal});
 const manual={op:'prepare',kind:'manual',offAir:true};
 const real={op:'prepare',kind:'room',at:authorizedAt};
 try{
  assert.equal(handler(manual,ctx('room-owner')).status,'prepared');
  assert.equal(handler(real,ctx('room-owner')).status,'silent');
  phase='ready';
  assert.equal(handler(manual,ctx('room-owner')).status,'silent');
  assert.equal(handler(real,ctx('other')).status,'silent');
  assert.equal(handler(real,ctx('room-owner','unknown')).status,'silent');
  assert.equal(handler({...real,text:'made up'},ctx('room-owner')).status,'silent');
  assert.equal(handler(real,ctx('room-owner')).status,'prepared');
  assert.equal(handler(real,ctx('room-owner')).status,'silent');
  assert.deepEqual(requested.map((r:any)=>r.line.kind),['manual','answer']);
 }finally{await worker.deactivate();}
});

test('a fresh welcome can be kept private and never offers voice',async()=>{
 const options={localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:21993/danmu',publicRoomWelcomeEnabled:false};
 const host=mockHost({settings:{defaultTheme:'startup_office',...options}});
 const {client}=createMockClient();
 const {LocalReactionChannel}=await import('./local-reaction-channel.ts');
 let controller!:BotWorldWorkerController,t=1770010300000,seq=0;
 const handlers=new Map<string,Function>();
 const transport=new LocalReactionChannel(async()=>new Response(JSON.stringify({
   ok:true,roomStatus:'live',reason:null,updatedAt:new Date(t).toISOString(),
   items:[{type:'enter',eventId:'ax-enter-'+String(seq).padStart(5,'0'),seq,tsMs:t,source:'webcast_mate_ax',count:3}],
  }),{headers:{'content-type':'application/json'}}),()=>t);
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{
   handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);
  }};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client,{nowMs:()=>t});
  Object.assign(controller,{localReactions:transport});
  await controller.init({disableAutoLoop:true});
  await controller.runPollTick(true);
  Object.assign(controller,{capturePanelId:'owner',captureOutput:{status:()=>({phase:'ready'}),dispose(){}}});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(id:string)=>({panel:{id,contributionId:'bot-world-stage',surface:'editor'},signal:new AbortController().signal});
 const op=(cmd:unknown,id='owner')=>handlers.get('botWorld.localRoomReaction')!(cmd,ctx(id));
 const projected=()=>handlers.get('botWorld.liveOfficeScene')!().scene;
 const tick=()=>new Promise<void>(r=>setImmediate(r));
 try{
  assert.equal(await op({op:'showFixed',action:'office',botId:'fake'}),null);
  assert.equal(await op({op:'showFixed',action:'office'},'other'),null);
  assert.equal((await op({op:'showFixed',action:'office',botId:'bot-sec'})).reaction?.speaker,0);
  assert.equal(projected().reaction?.speaker,0);
  assert.equal(projected().reaction?.kind,'office');
  assert.doesNotMatch(JSON.stringify(projected()),/bot-sec/);
  await op({op:'clearFixed'});
  assert.equal(projected().reaction,undefined);
  assert.equal((await op({op:'arm',confirmLive:true})).status.armed,true);
  await tick(); // First snapshot is baseline.
  t+=3000;++seq;await op({op:'lease'});await tick();
  const privateCue=(await op({op:'status'})).reaction;
  assert.equal(privateCue.kind,'enter');
  assert.equal(projected().reaction,undefined);assert.equal(projected().reactionPulse,undefined);
  assert.equal((await op({op:'status'},'other')).reaction,null);
  assert.equal(handlers.get('botWorld.ownerVoice')!({op:'prepare',kind:'room',at:t},ctx('owner')).status,'silent');
  transport.configure({...options,publicRoomWelcomeEnabled:true});
  assert.equal(projected().reaction,undefined);
  t+=15_000;++seq;
  // Live operator would have renewed its lease during the wait.
  await op({op:'arm',confirmLive:true});await tick();
  t+=3000;++seq;await op({op:'lease'});await tick();
  assert.equal((await op({op:'status'})).reaction?.kind,'enter');
  assert.deepEqual(projected().reaction,{kind:'enter',scope:'live',startsAt:t,endsAt:t+5000});
  await op({op:'pause'});assert.equal(projected().reaction,undefined);
 }finally{await worker.deactivate();}
});

test('automatic voice writes stay with the current authorized live capture owner and consume only a worker event',async()=>{
 const host=mockHost(),{client}=createMockClient();
 const epoch='44e140af-79d9-4b91-bc51-9afe03de67fb',controlId='292581d0-3bb0-4ae8-935c-711d343cc307',started:unknown[]=[];
 let controller!:BotWorldWorkerController,handler!:Function;
 let phase:'ready'|'stopped'='ready',automatic=true,granted=false,stops=0;
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{
   if(name==='botWorld.autoOwnerVoice')handler=fn;
   return orca.panels.handle(name as never,fn as never);
  }};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
  await controller.init({disableAutoLoop:true});
  Object.assign(controller,{capturePanelId:'owner',voiceCaptureEpoch:epoch,captureOutput:{status:()=>({phase}),dispose(){}},
   localReactions:{status:()=>({automatic,mode:'live'}),setDurablePublicGuests(){},setRememberedGuestHidden(){},publicFixedEnabled:true,
    authorizeAutomaticVoice:()=>true,clearAutomaticVoice(){},dispose(){},
    nextAutomaticVoice:()=>({kind:'welcome',at:1})},
   autoOwnerVoice:{configured:true,busy:false,stop(){stops++;granted=false;},dispose(){},
    start:async(owner:string,e:string,_control:string,scope:unknown,signal:AbortSignal,allow:()=>boolean)=>{
     if(!signal.aborted&&allow()){started.push([owner,e,scope]);granted=true;return true;}return false;},
    active:()=>granted,ping:async()=>granted,
    next:async(_owner:string,e:string,_control:string,claim:()=>unknown)=>({status:granted&&e===epoch?'fake-test-result':'silent',line:claim()}),
   }});
 },deactivate:()=>controller.dispose()},{host});
 const start={op:'autoStart',controlId,scope:['welcome'],confirmAudible:true};
 const ctx=(id:string,contributionId='bot-world-stage')=>({panel:{id,contributionId,surface:'editor'},signal:new AbortController().signal});
 try{
  assert.equal((await handler(start,ctx('other'))).status,'silent');
  assert.equal((await handler(start,ctx('owner','not-bot-world'))).status,'silent');
  assert.equal((await handler({...start,text:'unapproved'},ctx('owner'))).status,'silent');
  automatic=false;assert.equal((await handler(start,ctx('owner'))).status,'silent');automatic=true;
  phase='stopped';assert.equal((await handler(start,ctx('owner'))).status,'silent');phase='ready';
  const session=(controller as unknown as {session:{snapshot:WorldSnapshot;markRuntimeUnavailable:(e:Error)=>void}}).session;
  assert.equal((await handler(start,ctx('owner'))).status,'silent','Orca has not synced its runtime');
  assert.deepEqual(started,[]);
  session.snapshot.runtime.connected=true;session.snapshot.initialSyncComplete=true;
  assert.equal((await handler(start,ctx('owner'))).status,'active');
  assert.deepEqual(started,[['owner',epoch,['welcome']]]);
  const payload=await handler({op:'autoNext',controlId},ctx('owner'));
  assert.equal(payload.status,'fake-test-result');assert.equal(payload.line.kind,'welcome');
  assert.ok(['欢迎来到直播间！','Welcome to the stream!','라이브 방송에 오신 걸 환영해요!'].includes(payload.line.text));
  session.markRuntimeUnavailable(new Error('Synthetic Orca connection loss'));
  assert.equal((await handler({op:'autoPing',controlId},ctx('owner'))).status,'silent');
  assert.equal(granted,false);
  session.snapshot.runtime.connected=true;session.snapshot.initialSyncComplete=true;
  assert.equal((await handler({op:'autoPing',controlId},ctx('owner'))).status,'silent');
  assert.equal(granted,false);assert.ok(stops>0);
 }finally{await worker.deactivate();}
});

test('movie poster import persists approved local poster pixels through private trusted controls, never the source path; public capture cannot edit',async()=>{
 const host=mockHost({settings:{defaultTheme:'startup_office',redactMode:false}}),{client}=createMockClient();
 const handlers=new Map<string,Function>();let controller!:BotWorldWorkerController;
 const launch=()=>mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
  await controller.init({disableAutoLoop:true});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(contributionId:string,surface='editor')=>({panel:{id:'test-owner',contributionId,surface},signal:new AbortController().signal});
 const cmd={op:'import',slot:'owner',poster:{approved:true,title:'Local Artwork',pixels:btoa(String.fromCharCode(...new Uint8Array(88*100*2).fill(255))),sourcePath:'/private/photo.jpg'},makeDefault:true};
 let worker=await launch();
 try{
  const op=()=>handlers.get('botWorld.moviePosterEdit')!;
  const privateCtx=ctx('bot-world-stage'),publicCtx=ctx('bot-world-live-output','panel');
  assert.equal(await op()(cmd,publicCtx),false);
  assert.equal(await op()({...cmd,poster:{...cmd.poster,approved:false}},privateCtx),false);
  assert.equal(await op()(cmd,privateCtx),true);
  const frame={approved:true,pixels:cmd.poster.pixels};
  const getPublic=()=>handlers.get('botWorld.liveOfficeScene')!().scene;
  assert.deepEqual(getPublic().approvedMoviePosters.owner,frame);
  assert.ok(!JSON.stringify(getPublic()).includes('/private/photo.jpg'));
  assert.equal((await worker.request('botWorld.getState')).approvedMoviePosters.owner.title,'Local Artwork');
  assert.equal(await op()({op:'rename',slot:'owner',title:''},privateCtx),true);
  assert.equal((await worker.request('botWorld.getState')).approvedMoviePosters.owner.title,'');
  assert.deepEqual(getPublic().approvedMoviePosters.owner,frame);
  assert.equal(await op()({op:'restore',slot:'owner'},privateCtx),true);
  assert.equal((await worker.request('botWorld.getState')).approvedMoviePosters.owner.title,'Local Artwork');
  await worker.deactivate();worker=await launch();
  assert.deepEqual(getPublic().approvedMoviePosters.owner,frame,'previously approved raster survives the worker restart without reimport');
  assert.equal((await worker.request('botWorld.getState')).approvedMoviePosters.owner.title,'Local Artwork');
  assert.equal(await op()({op:'visibility',slot:'owner',enabled:false},privateCtx),true);
  assert.equal(handlers.get('botWorld.liveOfficeScene')!().scene.approvedMoviePosters.owner,false);
 }finally{await worker.deactivate();}
});

test('a persisted private voice choice restores only its exact scope in a fresh live owning capture; explicit room stop survives rebind',async()=>{
 const settings={defaultTheme:'startup_office',ownerRoomAutoVoiceEnabled:true,ownerRoomAutoVoiceUrl:'http://127.0.0.1:29849/v2/owner-voice',localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'};
 const host=mockHost({settings}),{client}=createMockClient();
 const epoch='44e140af-79d9-4b91-bc51-9afe03de67fb',controlId='292581d0-3bb0-4ae8-935c-711d343cc307',started:unknown[]=[];
 let controller!:BotWorldWorkerController,handler!:Function;
 let now=1770000800000,roomStatus='live',phase:'ready'|'stopped'='stopped',granted=false;
 const {LocalReactionChannel}=await import('./local-reaction-channel.ts');
 const channel=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus,items:[],reason:null}),{headers:{'content-type':'application/json'}}),()=>now);
 channel.configure(settings);
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{
   if(name==='botWorld.autoOwnerVoice')handler=fn;
   return orca.panels.handle(name as never,fn as never);
  }};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client,{nowMs:()=>now});
  await controller.init({disableAutoLoop:true});
  Object.assign(controller,{capturePanelId:'owner',voiceCaptureEpoch:epoch,captureOutput:{status:()=>({phase}),dispose(){}},
   localReactions:channel,
   autoOwnerVoice:{configured:true,busy:false,canRemember:async()=>true,stop(){granted=false;},dispose(){},
    start:async(owner:string,e:string,_control:string,scope:unknown,signal:AbortSignal,allow:()=>boolean)=>{
     if(!signal.aborted&&allow()){started.push([owner,e,scope]);granted=true;return true;}return false;
    },active:()=>granted,ping:async()=>granted}});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(id:string,contributionId='bot-world-stage')=>({panel:{id,contributionId,surface:'editor'},signal:new AbortController().signal});
 const resume={op:'autoResume',controlId};
 try{
  assert.equal((await handler(resume,ctx('owner'))).status,'silent');
  assert.equal((await handler({op:'saveDefault',scope:['welcome'],confirmAudible:true},ctx('owner','not-bot-world'))).status,'silent');
  assert.equal((await handler({op:'saveDefault',scope:['welcome'],confirmAudible:true},ctx('owner'))).status,'saved');
  assert.deepEqual(started,[]);assert.equal((await handler({op:'status'},ctx('owner'))).resumeReady,false);
  assert.equal((await handler({op:'status'},ctx('owner'))).captureGate,'not-ready');
  phase='ready';
  const session=(controller as unknown as {session:{snapshot:WorldSnapshot}}).session;
  session.snapshot.runtime.connected=true;session.snapshot.initialSyncComplete=true;
  assert.equal((await handler(resume,ctx('other'))).status,'silent');
  assert.equal((await handler({...resume,scope:['gift']},ctx('owner'))).status,'silent');
  assert.equal((await handler({op:'status'},ctx('owner'))).resumeReady,true);
  assert.equal((await handler({op:'status'},ctx('owner'))).captureGate,'owner');
  assert.equal((await handler({op:'enrollEntry',confirmAudible:true},ctx('other'))).status,'silent');
  assert.equal((await handler({op:'enrollEntry',confirmAudible:true},ctx('owner'))).status,'silent','existing chosen scope must not expand');
  assert.equal((await handler({op:'status'},ctx('other'))).captureGate,'other');
  Object.assign(controller,{capturePanelId:null});assert.equal((await handler({op:'status'},ctx('owner'))).captureGate,'unowned');
  Object.assign(controller,{capturePanelId:'owner'});assert.deepEqual(started,[]);
  assert.equal((await handler(resume,ctx('owner'))).status,'active');
  assert.deepEqual(started,[['owner',epoch,['welcome']]]);
  assert.equal(channel.nextAutomaticVoice('owner',controlId)?.kind,'welcome');
  assert.equal(channel.nextAutomaticVoice('owner',controlId),null);
  assert.equal((await handler({op:'pauseDefault'},ctx('owner'))).status,'saved');
  assert.equal((await handler({op:'status'},ctx('owner'))).pausedForRoom,true);assert.equal(granted,false);
  // Restarting the capture is not proof of a new room, and no arbitrary
  // renderer-supplied scope may silently reauthorize.
  Object.assign(controller,{voiceCaptureEpoch:'cbbdd7b6-ec17-4ab5-b8a2-2e588ebace10'});
  channel.stop();
  assert.equal((await handler(resume,ctx('owner'))).status,'silent');
  roomStatus='not_running';now+=3000;assert.equal((await handler({op:'status'},ctx('owner'))).pausedForRoom,true);
  roomStatus='idle';now+=3000;assert.equal((await handler({op:'status'},ctx('owner'))).pausedForRoom,false);
  roomStatus='live';now+=3000;assert.equal((await handler(resume,ctx('owner'))).status,'active');
  assert.deepEqual(started.at(-1),['owner','cbbdd7b6-ec17-4ab5-b8a2-2e588ebace10',['welcome']]);
  assert.equal((await handler({op:'forgetDefault'},ctx('owner'))).status,'saved');
  assert.equal((await handler(resume,ctx('owner'))).status,'silent');
  assert.equal(granted,false);
 }finally{await worker.deactivate();}
});

test('capture resolution persists privately and changes only the next copied link, never the running capture',async()=>{
 const host=mockHost(),{client}=createMockClient();
 const handlers=new Map<string,Function>();let controller!:BotWorldWorkerController;
 const launch=()=>mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
  await controller.init({disableAutoLoop:true});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(id:string,contributionId='bot-world-stage',surface='editor')=>({panel:{id,contributionId,surface},signal:new AbortController().signal});
 const owner=ctx('owner'),other=ctx('other'),readonly=ctx('public','bot-world-live-output','panel');
 const key='b'.repeat(48),link='http://127.0.0.1:18767/capture/#key='+key;
 let worker=await launch();
 try{
  const state=()=>handlers.get('botWorld.captureOutputStatus')!(undefined,owner);
  const set=(id:unknown,c=owner)=>handlers.get('botWorld.setCaptureResolution')!({resolution:id},c);
  const copy=(c=owner)=>handlers.get('botWorld.captureOutputLink')!(undefined,c);
  assert.equal((await state()).preferredResolution,'1080p');
  assert.equal(copy(),null);
  assert.equal(await set('2160p'),false);
  assert.equal(await set('1440p',readonly),false);
  const internal=controller as unknown as {capturePanelId:string|null;captureOutput:unknown};
  internal.capturePanelId='owner';
  internal.captureOutput={status:()=>({width:1920,height:1080,phase:'ready',startedAt:1,seenAt:null}),currentOwnerLink:()=>link,dispose:()=>{},stop:async()=>{}};
  assert.equal(await set('720p',other),false);
  assert.equal(await set('1440p'),true);
  assert.equal((await state()).preferredResolution,'1440p');
  assert.equal((await state()).width,1920,'active source itself has not been resized');
  assert.ok(!JSON.stringify(await state()).includes(key));
  assert.equal(copy(),link);
  assert.equal(copy(other),null);
  assert.equal(copy(readonly),null);
  internal.captureOutput=null;internal.capturePanelId=null;
  await worker.deactivate();worker=await launch();
  assert.equal((await state()).preferredResolution,'1440p');
  assert.equal(copy(),null);
 }finally{await worker.deactivate();}
});

test('persisted capture startup is anonymous until explicit adoption; one-time import never returns the old capability',async()=>{
 const host=mockHost(),{client}=createMockClient();
 const handlers=new Map<string,Function>();let controller!:BotWorldWorkerController;
 const key='ab'.repeat(24),link='http://127.0.0.1:18767/capture/#key='+key;
 let plan:{key:string;rehearsal:boolean}|null={key,rehearsal:false},phase:'ready'|'stopped'='stopped',restores=0,imports=0,stops=0,adopts=0;
 let initialized=true;
 const fakeKeys={readResume:async()=>plan,hasPendingRunMarker:async()=>!!plan,canImport:async()=>!initialized,
  rememberStopped:async()=>{plan=null;return true;},importOnce:async(k:string)=>{imports++;if(initialized||k!==key)return false;initialized=true;return true;}};
 const fakeOutput={status:()=>({phase,width:1920,height:1080,startedAt:null,seenAt:null}),
  restore:async(p:{key:string;rehearsal:boolean})=>{assert.deepEqual(p,plan);restores++;phase='ready';return {phase};},
  adopt:(v:{owner:string;rehearsal:boolean})=>{assert.equal(v.owner,'owner');adopts++;return {phase,url:link};},
  start:async(v:{owner:string;rehearsal:boolean})=>{assert.equal(v.owner,'');phase='ready';plan={key,rehearsal:v.rehearsal};return {phase,url:link};},
  stop:async()=>{stops++;phase='stopped';plan=null;return {phase};},resetLink:async()=>{phase='stopped';plan=null;return {phase,reset:true};},
  currentOwnerLink:()=>link,dispose(){}};
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);await controller.init({disableAutoLoop:true});
  Object.assign(controller,{captureKeys:fakeKeys,captureOutput:fakeOutput});
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(id:string,contributionId='bot-world-stage')=>({panel:{id,contributionId,surface:'editor'},signal:new AbortController().signal});
 const req=(name:string,input:unknown,c=ctx('owner'))=>handlers.get('botWorld.'+name)!(input,c);
 const internal=controller as unknown as {capturePanelId:string|null;voiceCaptureEpoch:string|null;restoreSavedCapture:()=>Promise<void>};
 try{
  await internal.restoreSavedCapture();assert.equal(restores,1);assert.equal(phase,'ready');
  assert.equal(internal.capturePanelId,null);assert.equal(internal.voiceCaptureEpoch,null);
  const restored=await req('captureOutputStatus',undefined);assert.equal(restored.canAdopt,true);assert.equal(restored.canManage,false);
  assert.ok(!JSON.stringify(restored).includes(key));assert.equal(await req('captureOutputLink',undefined),null);
  assert.ok(!Object.hasOwn(await req('captureOutputStart',{rehearsal:false}),'url'));
  await assert.rejects(()=>req('captureOutputAdopt',{confirm:false}));
  assert.equal((await req('captureOutputAdopt',{confirm:true})).url,link);
  assert.equal(internal.capturePanelId,'owner');assert.ok(internal.voiceCaptureEpoch);
  assert.equal(adopts,1);assert.equal(await req('captureOutputLink',undefined,ctx('other')),null);
  assert.equal((await req('captureOutputStop',undefined,ctx('other'))).canManage,false);
  assert.equal((await req('captureOutputStop',undefined)).phase,'stopped');assert.equal(stops,1);
  assert.equal(plan,null);await internal.restoreSavedCapture();assert.equal(restores,1);
  initialized=false;
  await assert.rejects(()=>req('captureOutputImportLink',{confirm:true,url:link},ctx('x','not-bot-world')));
  await assert.rejects(()=>req('captureOutputImportLink',{confirm:false,url:link}));
  assert.equal(imports,0);
  const imported=await req('captureOutputImportLink',{confirm:true,url:link});
  assert.equal(imported.imported,true);assert.equal(imported.canAdopt,true);assert.equal(imported.canManage,false);
  assert.ok(!JSON.stringify(imported).includes(key));assert.equal(internal.capturePanelId,null);assert.equal(internal.voiceCaptureEpoch,null);
  assert.equal(await req('captureOutputLink',undefined),null);assert.equal(imports,1);
  assert.equal((await req('captureOutputImportLink',{confirm:true,url:link})).error,'closing');
  assert.equal(imports,1);
  assert.equal((await req('captureOutputStop',undefined)).phase,'stopped');assert.equal(plan,null);assert.equal(stops,2);
  // A fresh fake vault delays import across deactivation; the old worker must not bind a new socket.
  let enter=()=>{},release=()=>{},lateServers=0;
  const entered=new Promise<void>(resolve=>{enter=resolve;});
  const persist=new Promise<void>(resolve=>{release=resolve;});
  fakeKeys.importOnce=async()=>{enter();await persist;return true;};
  Object.assign(controller,{captureServer:()=>{lateServers++;return fakeOutput;}});
  const migration=req('captureOutputImportLink',{confirm:true,url:link});
  try{await entered;controller.dispose();}finally{release();}
  const late=await migration;
  assert.equal(lateServers,0,'a deactivated worker cannot start a newly imported source');
  assert.equal(late.phase,'stopped');assert.equal(late.imported,true);assert.equal(plan,null);assert.ok(!Object.hasOwn(late,'url'));
 }finally{await worker.deactivate();}
});

test('the first capture requires explicit creation or migration even from a still-mounted older private pane',async()=>{
 const host=mockHost(),{client}=createMockClient();
 const handlers=new Map<string,Function>();let controller!:BotWorldWorkerController;
 let fresh=true,phase:'stopped'|'ready'='stopped',starts:unknown[]=[];
 const link='http://127.0.0.1:18767/capture/#key='+'31'.repeat(24);
 const store={canImport:async()=>fresh,readResume:async()=>null,hasPendingRunMarker:async()=>false,rememberStopped:async()=>true};
 const output={status:()=>({phase,width:1920,height:1080,seenAt:null,startedAt:null}),
  start:async(v:{owner:string;rehearsal:boolean;createNew?:true})=>{
    starts.push(v);if(fresh&&!v.createNew)throw Error('would accidentally consume migration');
    fresh=false;phase='ready';return {phase,url:link};
  },stop:async()=>{phase='stopped';return {phase};},resetLink:async()=>{throw Error('must not reset a first link');},dispose(){}};
 const worker=await mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);
  await controller.init({disableAutoLoop:true});Object.assign(controller,{captureKeys:store,captureOutput:output});
 },deactivate:()=>controller.dispose()},{host});
 const ctx={panel:{id:'owner',contributionId:'bot-world-stage',surface:'editor'},signal:new AbortController().signal};
 const req=(name:string,input:unknown)=>handlers.get('botWorld.'+name)!(input,ctx);
 const internal=controller as unknown as {capturePanelId:string|null;voiceCaptureEpoch:string|null;restoreSavedCapture:()=>Promise<void>};
 try{
  await internal.restoreSavedCapture();assert.equal(starts.length,0);assert.equal(phase,'stopped');
  assert.equal((await req('captureOutputStatus',undefined)).canImport,true);
  assert.equal((await req('captureOutputStart',{rehearsal:false})).error,'choose-link');
  assert.equal((await req('captureOutputStart',{rehearsal:true})).error,'choose-link');
  assert.equal((await req('captureOutputResetLink',{confirm:true})).error,'choose-link');
  assert.equal(starts.length,0);assert.equal(internal.capturePanelId,null);assert.equal(internal.voiceCaptureEpoch,null);
  assert.equal((await req('captureOutputStatus',undefined)).canImport,true);
  await assert.rejects(()=>req('captureOutputStart',{rehearsal:false,createNew:false}));
  assert.equal((await req('captureOutputStart',{rehearsal:false,createNew:true})).url,link);
  assert.deepEqual(starts,[{owner:'owner',rehearsal:false,createNew:true}]);
  assert.equal((await req('captureOutputStop',undefined)).phase,'stopped');
  assert.equal((await req('captureOutputStart',{rehearsal:false})).url,link);
  assert.deepEqual(starts.at(-1),{owner:'owner',rehearsal:false});
 }finally{await worker.deactivate();}
});


test('local exhibit media writes require a trusted private panel, survive restart, and never expose the other product slots',async()=>{
 const host=mockHost({settings:{defaultTheme:'startup_office',redactMode:false}}),{client}=createMockClient();
 const handlers=new Map<string,Function>();let controller!:BotWorldWorkerController;
 const launch=()=>mountWorker({default:async orca=>{
   const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
   controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);await controller.init({disableAutoLoop:true});await controller.runPollTick(true);
 },deactivate:()=>controller.dispose()},{host});
 const ctx=(contributionId:string,surface='editor')=>({panel:{id:'photo-owner',contributionId,surface},signal:new AbortController().signal});
 const edit=()=>handlers.get('botWorld.photoMediaEdit')!, projection=()=>handlers.get('botWorld.liveOfficeScene')!().scene;
 const {PHOTO_PIXELS_BASE64}=await import('../shared/photo-media.ts');
 const gallery={approved:true,pixels:'a'.repeat(PHOTO_PIXELS_BASE64)},product={...gallery,title:'Test exhibit',intro:'Locally approved example.'};
 let worker=await launch();
 try{
   assert.equal(await edit()({op:'gallery',image:gallery},ctx('bot-world-live-output','panel')),false);
   assert.equal(await edit()({op:'gallery',image:{...gallery,path:'/private/new-photo'}},ctx('bot-world-stage')),false);
   assert.equal(await edit()({op:'gallery',image:gallery},ctx('bot-world-stage')),true);
   assert.equal(await edit()({op:'product',slot:2,value:product},ctx('bot-world-stage')),true);
   assert.equal(await edit()({op:'mode',mode:'custom'},ctx('bot-world-stage')),true);
   const studio={mode:'fixed',scene:'garden'};
   assert.equal(await edit()({op:'studio',setting:studio},ctx('bot-world-live-output','panel')),false);
   assert.equal(await edit()({op:'studio',setting:{...studio,path:'/private/forbidden'}},ctx('bot-world-stage')),false);
   assert.equal(await edit()({op:'studio',setting:studio},ctx('bot-world-stage')),true);
   assert.deepEqual((await worker.request('botWorld.getState')).photoStudio,studio);
   assert.deepEqual(projection().photoStudio,studio);

   assert.ok(!JSON.stringify(projection()).includes('Test exhibit'),'no idle exhibit card before a coworker arrival');
   await worker.deactivate();worker=await launch();
   const stored=(await worker.request('botWorld.getState')).photoMedia;
   assert.equal(stored.mode,'custom');assert.deepEqual(stored.gallery,gallery);
   assert.deepEqual(stored.products,[null,null,product]);
   assert.deepEqual(stored.studio,studio);
   assert.deepEqual(projection().photoStudio,studio);

   assert.equal(await edit()({op:'mode',mode:'off'},ctx('bot-world-stage')),true);
   assert.equal(await edit()({op:'gallery',image:null},ctx('bot-world-stage')),true);
   assert.equal((await worker.request('botWorld.getState')).photoMedia.gallery,null);
   const {STUDIO_PIXELS_BASE64}=await import('../shared/photo-studio-backdrops.ts');
   const image={approved:true,pixels:'A'.repeat(STUDIO_PIXELS_BASE64)},slot='custom-1';
   const fixed={mode:'fixed',scene:slot,intervalSec:60,playlist:[slot,'city']};
   assert.equal(await edit()({op:'studio',setting:fixed},ctx('bot-world-stage')),false,'cannot select a nonexistent approved slot');
   assert.equal(await edit()({op:'studioArt',slot,image},ctx('bot-world-live-output','panel')),false);
   assert.equal(await edit()({op:'studioArt',slot,image:{...image,original:'private-file'}},ctx('bot-world-stage')),false);
   assert.equal(await edit()({op:'studioArt',slot,image},ctx('bot-world-stage')),true);
   assert.equal(await edit()({op:'studio',setting:fixed},ctx('bot-world-stage')),true);
   assert.deepEqual((await worker.request('botWorld.getState')).photoMedia.studioArt,{[slot]:image});
   assert.deepEqual(projection().photoMedia.studioArt,{[slot]:image});
   await worker.request('botWorld.setRedactMode',{redactMode:true});
   assert.equal((await worker.request('botWorld.getState')).photoMedia,undefined);
   assert.equal(projection().photoMedia,undefined);
   assert.ok(!JSON.stringify(projection().photoStudio).includes(slot));
   assert.equal(await edit()({op:'studioArt',slot,image:null},ctx('bot-world-stage')),false);
   await worker.request('botWorld.setRedactMode',{redactMode:false});
   await worker.deactivate();worker=await launch();
   assert.deepEqual((await worker.request('botWorld.getState')).photoStudio,fixed);
   assert.deepEqual(projection().photoMedia.studioArt,{[slot]:image});
   assert.equal(await edit()({op:'studioArt',slot,image:null},ctx('bot-world-stage')),true);
   assert.equal((await worker.request('botWorld.getState')).photoMedia.studioArt,undefined);
   assert.ok(!JSON.stringify(projection().photoStudio).includes(slot));
 }finally{await worker.deactivate();}
});

test('17 synthetic bots survive strict JSON on initial load, refresh, push and live operator RPC', async () => {
  const host = mockHost({ settings: { defaultTheme: 'startup_office', redactMode: false } });
  const { client } = createMockClient();
  client.botList = async () => ({ok:true,result:{bots:Array.from({length:17},(_,i)=>({
    id:'bot-'+i, name:'Demo '+i, agent:'claude', paused:false, specialty:''
  }))}});
  let controller!: BotWorldWorkerController;
  const worker = await mountWorker({
    default: async orca => {
      controller = new BotWorldWorkerController(orca, client);
      await controller.init({disableAutoLoop:true});
      await controller.runPollTick(true);
    },
    deactivate: async () => controller.dispose(),
  },{host});
  // Check the original object. A stringify-only check silently skips undefined.
  function strict(value:unknown, path:string){
    if(value===null || typeof value==='string' || typeof value==='boolean'||Number.isFinite(value))return;
    assert.ok(typeof value==='object',path+' is '+typeof value);
    for(const [k,v] of Object.entries(value as object))strict(v,path+'.'+k);
  }
  try {
    for(const name of ['botWorld.getState','botWorld.refresh'] as const){
      const p=await worker.request(name,{locale:'zh-CN'});
      assert.equal(p.snapshot.runtime.connected,true);
      assert.equal(Object.keys(p.snapshot.bots).length,17);
      assert.equal(p.snapshot.botOrder.length,17);
      strict(p,name);
    }
    const pushes=worker.posts.filter(p=>p.event==='botWorld.stateUpdated');
    assert.ok(pushes.length);
    for(const p of pushes)strict(p.payload,'push');
    strict(await worker.request('botWorld.liveOfficeScene'),'live');
  } finally {await worker.deactivate();}
});

test('selected saved office survives capture recovery on the same link; unrelated editors cannot overwrite it',async()=>{
 const host=mockHost({settings:{defaultTheme:'startup_office',showVersionBoard:true,showMovieBillboards:true,showDeliveryShowcase:true}});
 const {client}=createMockClient(),handlers=new Map<string,Function>();
 let controller!:BotWorldWorkerController;
 const fixtureKey='ab'.repeat(24),link='http://127.0.0.1:18767/capture/#key='+fixtureKey;
 const plan={key:fixtureKey,rehearsal:false};
 const launch=async()=>{
  let phase:'ready'|'stopped'='stopped';
  return mountWorker({default:async orca=>{
   const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
   controller=new BotWorldWorkerController({...orca,panels} as typeof orca,client);await controller.init({disableAutoLoop:true});
   Object.assign(controller,{captureKeys:{readResume:async()=>plan,hasPendingRunMarker:async()=>true,canImport:async()=>false},
    captureOutput:{status:()=>({phase,width:1920,height:1080,startedAt:null,seenAt:null}),
      restore:async()=>{phase='ready';return {phase};},adopt:()=>({phase,url:link}),
      currentOwnerLink:()=>link,dispose(){}}});
  },deactivate:()=>controller.dispose()},{host});
 };
 const restore=()=> (controller as unknown as {restoreSavedCapture:()=>Promise<void>}).restoreSavedCapture();
 const req=(name:string,input?:unknown,id='office-a',surface='editor')=>handlers.get('botWorld.'+name)!(input,{panel:{id,contributionId:surface==='editor'?'bot-world-stage':'bot-world-panel',surface},signal:new AbortController().signal});
 const scene=async()=> (await req('liveOfficeScene')).scene;
 const canonical=<T,>(x:T)=>JSON.parse(JSON.stringify(x??null));
 const layout={schema:1,theme:'startup_office',atmosphere:'night',weather:'auto',tokenPoint:[270,161],versionBoardPlacement:[514,730],
  movieBoardPlacements:{'movie.owner':[280,728],'movie.cinema':[360,728]},
  photoLayout:{version:1,theme:'startup_office',revision:1,positions:{'photo-corner':[655,390]}},officeFixtures:null,
  displayInventory:{schema:1,stowed:['token-board','display-rack','whiteboard'],positions:{'movie.owner':[280,728],'movie.cinema':[360,728],'showcase-board':[856,200]}}};
 let worker=await launch();
 try{
  await restore();
  assert.equal((await req('captureOutputAdopt',{confirm:true})).url,link);
  assert.equal(await req('captureVersionBoard',{point:layout.versionBoardPlacement,tokenPoint:layout.tokenPoint,movieBoardPlacements:layout.movieBoardPlacements,photoLayout:layout.photoLayout,displayInventory:layout.displayInventory}),true);
  const before=await scene();
  assert.deepEqual(canonical(before.displayInventory),layout.displayInventory);
  assert.deepEqual(canonical(before.photoLayout),layout.photoLayout);
  assert.deepEqual(canonical(before.movieBoardPlacements),layout.movieBoardPlacements);
  assert.equal(await req('captureVersionBoard',{layout},'office-b'),false);
  await worker.deactivate();worker=await launch();await restore();
  const restored=await scene();
  assert.deepEqual(canonical(restored.displayInventory),layout.displayInventory,'stored objects cannot resurrect after worker recovery');
  assert.deepEqual(canonical(restored.photoLayout),layout.photoLayout);
  assert.deepEqual(canonical(restored.movieBoardPlacements),layout.movieBoardPlacements);
  assert.deepEqual(restored.versionBoardPlacement,layout.versionBoardPlacement);
  assert.equal((await req('captureOutputStatus')).canAdopt,true);
  assert.equal(await req('captureOutputLink'),null,'no restored control capability');
  const saved=(await req('getState')).captureOfficeLayout;
  assert.ok(saved);
  assert.equal((await req('captureOutputAdopt',{confirm:true,matchSavedOffice:true,layout:{...saved,theme:'cozy_cafe'}},'office-b')).canManage,false);
  assert.equal(await req('captureOutputLink',undefined,'office-b'),null);
  assert.equal((await req('captureOutputAdopt',{confirm:true,matchSavedOffice:true,layout:saved})).url,link);
  assert.equal((await req('captureOutputAdopt',{confirm:true,matchSavedOffice:true,layout:saved},'office-b')).canManage,false,'cannot steal active owner');
  assert.equal((await req('captureVersionBoard',{layout})),false,'a stale mounted editor cannot replace a selected office');
  assert.equal((await req('captureVersionBoard',{layout,expected:saved})),true);
  assert.equal((await scene()).atmosphere,'night');
  await req('setTheme',{themeId:'cozy_cafe'},'office-b');
  assert.equal((await scene()).theme,'startup_office','unrelated global theme cannot overwrite capture selection');
  assert.equal(await req('captureVersionBoard',{layout:{...layout,tokenPoint:[0,0]}}),false);
  assert.deepEqual(canonical((await scene()).displayInventory),layout.displayInventory);
  const b={...layout,theme:'cozy_cafe',atmosphere:'day'};
  assert.equal((await req('captureOutputStatus',undefined,'office-b')).canUseOffice,true);
  assert.equal((await req('captureOutputAdopt',{confirm:true,replaceOffice:true,layout:b},'office-b')).url,link);
  assert.equal((await scene()).theme,'cozy_cafe');
  assert.equal((await scene()).displayInventory,undefined);
  assert.equal(await req('captureVersionBoard',{layout},'office-a'),false);
  assert.equal(await req('captureOutputLink',undefined,'office-a'),null);
  assert.equal(await req('captureOutputLink',undefined,'office-b'),link);
  assert.equal(await req('captureVersionBoard',{layout},'office-b','panel'),false);
 }finally{await worker.deactivate();}
});
