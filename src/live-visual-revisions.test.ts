import {assert,test} from 'orca/testing';
import {CaptureVisualRevisions} from './live-visual-revisions.ts';
import {CAPTURE_VISUALS,safeVisualState, type CaptureVisualRevision} from '../shared/live-visual-contract.ts';
const source='b'.repeat(24),other='c'.repeat(24);
const start=1_000_000;
const make=()=>{let t=start;return {m:new CaptureVisualRevisions(()=>t),step:(ms:number)=>{t+=ms;}};};
const ack=(revision:CaptureVisualRevision,stage:'ready'|'applied'|'failed')=>({...revision,source,stage});
test('only the private owner of a rehearsed source can propose a known asset and commit after a matching browser proof',()=>{
 const {m}=make();m.begin(source,'private-a',true);
 assert.equal(m.propose('private-b',{id:'apricot-windows',reviewed:true}).phase,'denied');
 assert.equal(m.propose('private-a',{id:'apricot-windows',reviewed:false}).phase,'denied');
 assert.equal(m.propose('private-a',{id:'https://example.invalid/payload',reviewed:true}).phase,'denied');
 assert.equal(m.propose('private-a',{id:'apricot-windows',reviewed:true,file:'/tmp/secret'}).phase,'denied');
 const p=m.propose('private-a',{id:'apricot-windows',reviewed:true});
 assert.equal(p.phase,'preloading');assert.ok(p.candidate);
 assert.equal(m.commit('private-a',p.candidate.revision).phase,'not-ready');
 assert.equal(m.ack({...ack(p.candidate,'ready'),source:other}),false);
 assert.equal(m.ack({...ack(p.candidate,'ready'),digest:'a'.repeat(64)}),false);
 assert.equal(m.ack(ack(p.candidate,'ready')),true);
 assert.equal(m.projection()?.active.id,'base');
 assert.equal(m.commit('private-b',p.candidate.revision).phase,'denied');
 assert.equal(m.commit('private-a',p.candidate.revision).phase,'committing');
 assert.equal(m.projection()?.active.id,'apricot-windows');
 assert.equal(m.ack(ack(p.candidate,'applied')),true);
 assert.equal(m.status('private-a').phase,'applied');
 assert.equal(m.status('private-a').previous?.id,'base');
 assert.ok(!JSON.stringify(m.status('private-a')).includes('private-a'));
});
test('a bad or interrupted candidate retains the old animation surface and may be rolled back without a new URL',()=>{
 const {m,step}=make(); m.begin(source,'p',true);
 const a=m.propose('p',{id:'apricot-windows',reviewed:true}).candidate!;
 m.ack(ack(a,'ready'));m.commit('p',a.revision);m.ack(ack(a,'applied'));
 const b=m.propose('p',{id:'turntable-lagoon',reviewed:true}).candidate!;
 assert.equal(m.ack(ack(b,'failed')),true);
 assert.equal(m.projection()?.active.id,'apricot-windows');
 const c=m.propose('p',{id:'turntable-lagoon',reviewed:true}).candidate!;
 step(35_000);
 assert.equal(m.ack(ack(c,'ready')),false);
 assert.equal(m.projection()?.active.id,'apricot-windows');
 const accepted=m.propose('p',{id:'turntable-lagoon',reviewed:true}).candidate!;
 m.ack(ack(accepted,'ready'));m.commit('p',accepted.revision);m.ack(ack(accepted,'applied'));
 const d=m.propose('p',{rollback:true,reviewed:true}).candidate!;
 assert.equal(d.id,'apricot-windows');
 m.ack(ack(d,'ready'));m.commit('p',d.revision);m.ack(ack(d,'applied'));
 assert.equal(m.projection()?.active.id,'apricot-windows');
 assert.equal(m.projection()?.source,source);
 assert.ok(m.status('p').audit.length<=64);
});
test('two successful visual switches per rolling hour; no simultaneous draft or unvalidated production access',()=>{
 const {m,step}=make();m.begin(source,'p',false);
 assert.equal(m.propose('p',{id:'apricot-windows',reviewed:true}).phase,'denied');
 m.begin(source,'p',true);
 for(const id of ['apricot-windows','turntable-lagoon']){
  const rev=m.propose('p',{id,reviewed:true}).candidate!;
  assert.equal(m.propose('p',{id:'base',reviewed:true}).phase,'busy');
  m.ack(ack(rev,'ready'));m.commit('p',rev.revision);m.ack(ack(rev,'applied'));
 }
 assert.equal(m.propose('p',{id:'base',reviewed:true}).phase,'limited');
 step(3_600_001);
 assert.equal(m.propose('p',{id:'base',reviewed:true}).phase,'preloading');
 m.close();
 assert.equal(m.projection(),null);
});
test('capture projection accepts only the manifest digest, bounded IDs, and no executable or source credentials',()=>{
 const base={id:'base',digest:CAPTURE_VISUALS.base.digest,revision:0};
 const known={id:'turntable-lagoon',digest:CAPTURE_VISUALS['turntable-lagoon'].digest,revision:1};
 const v=safeVisualState({source,active:base,candidate:{...known,url:'https://outside.invalid',shell:'discard'}});
 assert.deepEqual(v,{source,active:base,candidate:known});
 assert.equal(safeVisualState({source:'token-secret',active:base}),null);
 assert.equal(safeVisualState({source,active:{...known,digest:'c'.repeat(64)}}),null);
});

test('24h fake clock bounds observations, limits the daily allowance, and retains no principal after close',()=>{
 const {m,step}=make();m.begin(source,'private-panel',true);
 const assets=['apricot-windows','turntable-lagoon'] as const;
 for(let unit=0;unit<8;unit++){
  const draft=m.propose('private-panel',{id:assets[unit%2],reviewed:true}).candidate!;
  assert.ok(draft);
  m.ack(ack(draft,'ready'));m.commit('private-panel',draft.revision);m.ack(ack(draft,'applied'));
  if(unit<7)step(1_800_002);
 }
 step(3_600_005);
 assert.equal(m.propose('private-panel',{id:assets[0],reviewed:true}).phase,'limited');
 step(86_400_005);
 assert.equal(m.propose('private-panel',{id:assets[0],reviewed:true}).phase,'preloading');
 m.suspend();assert.equal(m.status('private-panel').phase,'failed');
 assert.equal(m.projection()?.active.id,'turntable-lagoon');
 m.close();m.begin(other,'another-panel',true);
 assert.equal(m.status('another-panel').audit.length,0);
 assert.equal(m.status('private-panel').phase,'inactive');
});
