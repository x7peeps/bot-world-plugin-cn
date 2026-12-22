import {assert,test} from 'orca/testing';
import {captureModuleCompiler} from './live-output-assets.ts';

test('capture compilation uses a runtime-provided compiler and only falls back to the local Bun transpiler',()=>{
 const calls:string[]=[];
 class FixtureBun {
  constructor(input:{loader:'ts'}){assert.deepEqual(input,{loader:'ts'});calls.push('Bun');}
  transformSync(script:string){calls.push(script);return 'export const value = 2;';}
 }
 const a=captureModuleCompiler((s,options)=>{assert.equal(options.mode,'transform');calls.push('Node '+s);return 'node-js';},{Transpiler:FixtureBun});
 assert.equal(a('authored module'),'node-js');assert.deepEqual(calls,['Node authored module']);
 const b=captureModuleCompiler(undefined,{Transpiler:FixtureBun});
 assert.equal(b('bundled TypeScript'),'export const value = 2;');
 assert.equal(b('second source'),'export const value = 2;');
 assert.deepEqual(calls,['Node authored module','Bun','bundled TypeScript','second source']);
 assert.throws(()=>captureModuleCompiler(undefined,undefined),/compiler is unavailable/i);
});
