import {assert,test} from 'orca/testing';
import {mkdtempSync,mkdirSync,realpathSync,renameSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {BotDeliverableStore, type LocalBotIdentity} from './bot-deliverables.ts';

function fixture(){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'bw-safe-output-')));
  const bot=(n:number,id:string,name:string)=>{
    const home=join(root,'bot-'+n), deliveries=join(home,'deliveries');
    mkdirSync(deliveries,{recursive:true,mode:0o700});
    writeFileSync(join(home,'bot.json'), JSON.stringify({id,name}));
    return {home,deliveries};
  };
  const a=bot(100,'alpha','Amber'), b=bot(200,'beta','Bel');
  let permitted=true;
  let roster:LocalBotIdentity[]=[{id:'alpha',name:'Amber'},{id:'beta',name:'Bel'}];
  const store=new BotDeliverableStore(root,()=>permitted?{runtimeId:'local-a',roster}:null);
  return {a,b,bot,store,root,roster,setAllowed:(v:boolean)=>{permitted=v;},remove:()=>rmSync(root,{recursive:true,force:true})};
}

test('discover identity only from the verified roster and dedicated folder; list 12 selected records',async()=>{
  const f=fixture();
  try {
    for(let i=0;i<19;i++)writeFileSync(join(f.a.deliveries,'document-'+i+'.md'),'# Shipping note');
    writeFileSync(join(f.a.home,'not-delivered.md'),'not published');
    writeFileSync(join(f.a.deliveries,'.env'),'fixture');
    writeFileSync(join(f.b.deliveries,'different.md'),'different');
    assert.deepEqual((await f.store.catalog()).sort(),['alpha','beta']);
    const list=await f.store.list('alpha');
    assert.equal(list.length,12);
    assert.ok(list.every(x=>x.name.startsWith('document-')&&x.kind==='markdown'&&!JSON.stringify(x).includes(f.root)));
    assert.equal(await f.store.part('beta',list[0].token,0),null);
    const part=await f.store.part('alpha',list[0].token,0);
    assert.equal(atob(part!.base64),'# Shipping note');
    assert.equal(await f.store.part('alpha','../alpha',0),null);
  } finally {f.remove();}
});

test('files in an unbound or duplicate-identity directory, links, dot files and nested entries are never listed',async()=>{
  const f=fixture();
  try{
    writeFileSync(join(f.a.home,'private.txt'),'not delivered');
    symlinkSync(join(f.a.home,'private.txt'),join(f.a.deliveries,'linked.txt'));
    mkdirSync(join(f.a.deliveries,'sub'));
    writeFileSync(join(f.a.deliveries,'sub','nested.txt'),'not delivered');
    writeFileSync(join(f.a.deliveries,'response.txt'),'expected');
    assert.deepEqual((await f.store.list('alpha')).map(x=>x.name),['response.txt']);
    f.bot(300,'alpha','Wrong');
    assert.deepEqual(await f.store.list('alpha'),[]);
    f.roster.push({id:'new',name:'Bel'});
    assert.deepEqual(await f.store.list('beta'),[]);
  }finally{f.remove();}
});

test('privacy changes, replacements with the same filename and changed identity invalidate old reads',async()=>{
  const f=fixture();
  try{
    const name=join(f.a.deliveries,'plain.txt');
    writeFileSync(name,'old');
    const [first]=await f.store.list('alpha');
    assert.ok(await f.store.valid('alpha',first.token));
    renameSync(name,join(f.a.deliveries,'old.txt'));
    writeFileSync(name,'new');
    assert.equal(await f.store.valid('alpha',first.token),false);
    assert.equal(await f.store.part('alpha',first.token,0),null);
    const [next]=await f.store.list('alpha');
    f.setAllowed(false);
    assert.deepEqual(await f.store.catalog(),[]);
    assert.equal(await f.store.part('alpha',next.token,0),null);
    f.setAllowed(true);
    const [third]=await f.store.list('alpha');
    writeFileSync(join(f.a.home,'bot.json'),JSON.stringify({id:'unknown',name:'Amber'}));
    assert.equal(await f.store.part('alpha',third.token,0),null);
  }finally{f.remove();}
});

test('a renamed delivery folder or extension spoof cannot expose outside content',async()=>{
  const f=fixture();
  try{
    const dir=f.a.deliveries;
    writeFileSync(join(dir,'copy.jpg'),'<html>inert fixture</html>');
    const [entry]=await f.store.list('alpha');
    assert.equal(await f.store.part('alpha',entry.token,0),null);
    renameSync(dir,join(f.a.home,'older'));
    symlinkSync(f.b.deliveries,dir);
    assert.deepEqual(await f.store.list('alpha'),[]);
  }finally{f.remove();}
});

test('IPC parts are fixed below the frame budget and large artifacts stay metadata-only',async()=>{
  const f=fixture();
  try{
    const name=join(f.a.deliveries,'long.txt');
    const chunk=120*1024;
    writeFileSync(name,'a'.repeat(chunk)+'END');
    const large=join(f.a.deliveries,'oversize.md');
    writeFileSync(large,'a'.repeat(512*1024+1));
    const entries=await f.store.list('alpha');
    const entry=entries.find(x=>x.name==='long.txt')!;
    const info=entries.find(x=>x.name==='oversize.md')!;
    assert.equal(info.kind,'info');
    assert.equal(await f.store.part('alpha',info.token,0),null);
    assert.equal(await f.store.part('alpha',entry.token,1),null);
    const first=await f.store.part('alpha',entry.token,0);
    assert.ok(first&&JSON.stringify(first).length<220*1024);
    assert.equal(first?.size,chunk);
    assert.equal(first?.done,false);
    const last=await f.store.part('alpha',entry.token,chunk);
    assert.equal(atob(last!.base64),'END');
    assert.equal(last?.done,true);
  }finally{f.remove();}
});

test('current Orca profile homes and legacy numbered homes share one strict identity boundary',async()=>{
  const f=fixture();
  try{
    const profile=join(f.root,'orchid-profile'),root=join(profile,'bots'),home=join(root,'new-qa-bot');
    mkdirSync(join(home,'artifacts'),{recursive:true,mode:0o700});
    writeFileSync(join(home,'bot.json'),JSON.stringify({id:'new',name:'Modern'}));
    writeFileSync(join(home,'artifacts','notes.txt'),'profile fixture');
    f.roster.push({id:'new',name:'Modern'});
    const store=new BotDeliverableStore([{path:root,layout:'profile'},{path:f.root,layout:'legacy'}],()=>({runtimeId:'local-a',roster:f.roster}));
    assert.deepEqual((await store.catalog()).sort(),['alpha','beta','new']);
    const [note]=await store.list('new');
    assert.equal(atob((await store.part('new',note.token,0))!.base64),'profile fixture');
    f.bot(300,'new','Modern');
    assert.deepEqual(await store.list('new'),[]);
    assert.equal(await store.valid('new',note.token),false);
    assert.equal(await store.part('new',note.token,0),null);
  }finally{f.remove();}
});
