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
 assert.match(entry,/paint\(\{\.\.\.old,scene,feed:'retrying',cue:null,qqMusic:\{state:'idle'\},publicAnswer:undefined\}\)/);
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
 for(const name of ['panel','editor'])assert.match(file(name+'/main.ts'),/document.body,\{toolbar,closeMenu:\(\)=>captureMenu.close\(\),[^\n]+?operator:/);
});
