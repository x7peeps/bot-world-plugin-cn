import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {OfficeRetryBudget} from '../shared/office-render-recovery.ts';
import {OFFICE_RECOVERY_COPY} from '../shared/i18n-office-recovery.ts';

const file=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('graphics retries are bounded and a new incident resets only after success or a manual retry',()=>{
 const budget=new OfficeRetryBudget();
 assert.deepEqual([budget.take(),budget.take(),budget.take(),budget.take(),budget.take()],[300,1200,3300,null,null]);
 budget.reset();
 assert.equal(budget.take(),300);
 for(const locale of ['zh-CN','en','ko'] as const){
   assert.notEqual(OFFICE_RECOVERY_COPY[locale].graphics,OFFICE_RECOVERY_COPY[locale].asset);
   assert.ok(OFFICE_RECOVERY_COPY[locale].retry);
 }
});
test('public capture retains only an anonymous placeholder/health notice, no owner control or recovery button',()=>{
 const page=file('live-output/index.html'),entry=file('live-output/capture-entry.ts');
 assert.doesNotMatch(page,/<(?:button|input|textarea|iframe)|bw-live-scene-controls|bw-live-console|clipboard/i);
 assert.match(page,/id="boot-scene"/);
 assert.match(page,/id="capture-status"/);
 assert.match(entry,/visuals\.close\(\);painter\.protect\(\);hud\.hidden=true;preview\.hidden=true;health\.hidden=true;boot\.hidden=true/);
 assert.match(entry,/previous=\{\.\.\.old,scene,feed:'retrying',cue:null,qqMusic:\{state:'idle'\},publicAnswer:undefined,visual:undefined\}/);
 assert.doesNotMatch(entry,/location\.reload|window\.open\(|clipboard|mediaDevices/);
});
test('quiet live toolbar preserves background recovery and the worker owner revoke guard',()=>{
 const scene=file('shared/live-office-scene.ts'),css=file('shared/styles.css'),worker=file('src/worker.ts');
 assert.match(scene,/new QuietLiveToolbar\(this.dialog,owner.toolbar\)/);
 assert.match(scene,/keepAnimatingWhenHidden:privateRecovery/);
 assert.match(scene,/if\(document.hidden\)this.owner\?\.operator\?\.releaseKeys/);
 assert.doesNotMatch(scene,/document.hidden&&this.dialog.open\)this.mask\(\)/);
 assert.match(css,/\.bw-live-quiet-toolbar\{position:absolute;[^\n]*transform:translateY\(calc\(-100%/);
 assert.match(worker,/this.capturePanelId!==null&&ctx.panel.id!==this.capturePanelId/);
 for(const name of ['panel','editor'])assert.match(file(name+'/main.ts'),/document.body,\{artifactMediaReader:readOperatorArtifactMedia,toolbar,closeMenu:\(\)=>captureMenu.close\(\),[^\n]+?operator:/);
});

test('media-only worker updates refresh the visible operator without starting extra recurring polls or showing the covered canvas',()=>{
 const scene=file('shared/live-office-scene.ts');
 assert.match(scene,/this\.loop=setInterval\(\(\)=>void this.sync\(\),2000\)/);
 assert.match(scene,/if\(this.reading\|\|!this.dialog.open\)return/);
 assert.match(scene,/refresh\(\)\{if\(this.reading&&this.dialog.open\)\{this.refreshQueued=true;return;\}/);
 assert.match(scene,/if\(this.refreshQueued&&this.dialog.open\)\{this.refreshQueued=false;queueMicrotask/);
 assert.match(scene,/seenMedia!==this.mediaNoticeRevision&&this.mediaNotice/);
 assert.match(scene,/sameOperatorMediaScope\(n.scope,this.mediaViewScope\)&&sameOperatorMediaRoster\(n.ids,this.privateBotIds\)/);
 for(const name of ['panel','editor']){
  const source=file(name+'/main.ts');
  assert.match(source,/mediaChanged=deliveryMediaCueChanged\(livePayload.deliveryPreview,nextPayload.deliveryPreview\)/);
  assert.match(source,/if\(mediaChanged&&liveScene.dialog.open\)liveScene.observeApprovedMediaCue\(nextPayload.deliveryPreview,liveOfficeCoworkerIds\(nextPayload.snapshot\),nextPayload.mediaViewScope\)/);
  assert.match(source,/artifactSurfaceAllowed:\(\)=>!liveScene.dialog.open/);
 }
});

test('capability expiration distinguishes access rejected and protective stop from a retryable outage',async()=>{
 const {captureResponse,captureCapability}=await import('../shared/live-output-state.ts');
 const {CAPTURE_NOTICE}=await import('../shared/i18n-office-recovery.ts');
 assert.deepEqual([200,304,401,403,410,429,500,503].map(captureResponse),['body','cached','access','access','stopped','retry','retry','retry']);
 const old='a'.repeat(48),fresh='b'.repeat(48);
 assert.equal(captureCapability('',old),old);
 assert.equal(captureCapability('#key='+fresh,old),fresh);
 assert.equal(captureCapability('#key=bad',old),'');
 assert.equal(captureCapability('#key='+old+'&key='+fresh,old),'');
 assert.equal(captureCapability('#unrelated=yes',old),'');
 assert.equal(captureCapability('','bad'),'');
 for(const locale of ['zh-CN','en','ko'] as const)assert.ok(CAPTURE_NOTICE[locale].access&&CAPTURE_NOTICE[locale].retrying);
});

test('dedicated capture resumes the same page using online and restored navigation lifecycle, without navigating or refreshing',()=>{
 const entry=file('live-output/capture-entry.ts');
 for(const name of ['online','pagehide','pageshow'])assert.ok(entry.includes("addEventListener('"+name+"'"),name);
 assert.match(entry,/const fragment=location\.hash/);
 assert.match(entry,/captureCapability\(fragment,stored\)/);
 assert.match(entry,/history\.replaceState\(null,'','\/capture\/'\+\(location\.search\?captureSearch\(resolution\):''\)\)/);
 assert.match(entry,/new LiveScenePainter\(canvas,true,false,undefined,resolution,\(ref,signal\)=>readCaptureArtifactMedia\(ref,key,signal\)\)/);
 assert.match(entry,/captureResponse\(r\.status\)/);
 assert.doesNotMatch(entry,/location\.reload|setInterval|localStorage/);
});

test('protective stop keeps the room black and only probes the same valid link at low frequency',()=>{
 const entry=file('live-output/capture-entry.ts');
 assert.match(entry,/const STOPPED_PROBE_MS=30_000/);
 assert.match(entry,/outcome==='stopped'\)\{waitForExplicitStart\(\);delay=STOPPED_PROBE_MS;return;/);
 assert.match(entry,/if\(waitingForOwner\)delay=STOPPED_PROBE_MS/);
 assert.match(entry,/if\(waitingForOwner\)\{schedule\(STOPPED_PROBE_MS\);return;\}/);
 assert.match(entry,/if\(resume\)\{painter\.setActive\(true\);painter\.setCaptureVisual\(null\);\}/);
 assert.doesNotMatch(entry,/fetch\(['"]\/[^'"]*(?:start|resume|rotate|ticket|renew)/);
});


test('only the visible operator uses at most two private parts; ordinary renderer keeps its serial reader',()=>{
 for(const name of ['panel','editor']){
  const source=file(name+'/main.ts');
  assert.match(source,/const readArtifactMedia:ArtifactMediaReader=\(ref,signal\)=>readPrivateArtifactMedia\(ref,.*?,signal\);/);
  assert.match(source,/const readOperatorArtifactMedia:ArtifactMediaReader=\(ref,signal\)=>readPrivateArtifactMedia\(ref,.*?,signal,2\);/);
  assert.equal((source.match(/artifactMediaReader:readOperatorArtifactMedia/g)||[]).length,1);
  assert.equal((source.match(/artifactMediaReader:readArtifactMedia/g)||[]).length,1);
 }
});
