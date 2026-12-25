import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {createToolbarChrome,syncToolbarChrome,type ToolbarChromeHandlers,type ToolbarSyncState} from '../shared/toolbar-chrome.ts';
import {foreignScripts} from './language-scripts.ts';
import {QuietLiveToolbar} from '../shared/quiet-live-toolbar.ts';
import {attachTooltips,setTooltip,TOOLTIP_HOVER_DELAY_MS} from '../shared/tooltip.ts';

class ElementStub{
  dataset:Record<string,string>={};
  style:Record<string,string>={};
  private events=new Map<string,Set<(event:object)=>void>>();
  private attr=new Map<string,string>();
  className='';textContent='';hidden=false;open=false;children:ElementStub[]=[];
  parentNode:ElementStub|null=null;
  constructor(readonly tag:string){}
  get firstChild(){return this.children[0]??null;}
  get isConnected():boolean{return this.tag==='body'||Boolean(this.parentNode?.isConnected);}
  append(...children:ElementStub[]){children.forEach(child=>this.appendChild(child));}
  appendChild(child:ElementStub){child.remove();child.parentNode=this;this.children.push(child);return child;}
  removeChild(child:ElementStub){if(this.children.includes(child)){this.children=this.children.filter(c=>c!==child);child.parentNode=null;}return child;}
  remove(){this.parentNode?.removeChild(this);}
  before(child:ElementStub){
    const parent=this.parentNode;
    if(parent){child.remove();child.parentNode=parent;parent.children.splice(parent.children.indexOf(this),0,child);}
  }
  replaceWith(child:ElementStub){this.before(child);this.remove();}
  setAttribute(name:string,value:string){this.attr.set(name,value);}
  getAttribute(name:string){return this.attr.get(name)??null;}
  removeAttribute(name:string){this.attr.delete(name);}
  contains(node:ElementStub|null):boolean{return Boolean(node&&(node===this||this.children.some(c=>c.contains(node))));}
  closest(selector:string):ElementStub|null{
    if(selector==='[data-bw-tip]'&&this.attr.has('data-bw-tip')||selector==='dialog'&&this.tag==='dialog')return this;
    return this.parentNode?.closest(selector)??null;
  }
  matches(selector:string){return selector===':focus-visible'&&this.tag==='button';}
  getBoundingClientRect(){return {width:40,height:24,top:20,bottom:44,left:20,right:60};}
  classList={
    add:(name:string)=>{if(!this.className.split(' ').includes(name))this.className+=' '+name;},
    remove:(name:string)=>{this.className=this.className.split(' ').filter(n=>n!==name).join(' ');},
    toggle:(name:string,show?:boolean)=>{
      const active=show??!this.className.split(' ').includes(name);
      this.classList[active?'add':'remove'](name);return active;
    },
  };
  addEventListener(name:string,handler:(event:object)=>void){
    if(!this.events.has(name))this.events.set(name,new Set());
    this.events.get(name)?.add(handler);
  }
  removeEventListener(name:string,handler:(event:object)=>void){this.events.get(name)?.delete(handler);}
  fire(name:string,event:object={}){for(const handler of this.events.get(name)??[])handler(event);}
}

async function withLiveToolbar(run:(fixture:{
  normal:ElementStub;body:ElementStub;dialog:ElementStub;toolbar:ElementStub;
  button:ElementStub;drawer:QuietLiveToolbar;win:ElementStub;
})=>void|Promise<void>){
  const g=globalThis as Record<string,unknown>;
  const keys=['document','window','Node','Element','HTMLElement'] as const;
  const saved=keys.map(k=>g[k]);
  const body=new ElementStub('body'),normal=new ElementStub('main'),dialog=new ElementStub('dialog');
  const toolbar=new ElementStub('nav'),button=new ElementStub('button'),win=new ElementStub('window');
  body.append(normal,dialog);normal.append(toolbar);toolbar.append(button);
  dialog.open=true;
  const dom=Object.assign(new ElementStub('doc'),{body,documentElement:{lang:''},createElement:(tag:string)=>new ElementStub(tag),
    createTextNode:(text:string)=>Object.assign(new ElementStub('text'),{textContent:text}),
    createComment:()=>new ElementStub('comment'),activeElement:null,querySelectorAll:()=>[dialog]});
  Object.assign(g,{document:dom,window:Object.assign(win,{innerWidth:440,innerHeight:720}),
    Node:ElementStub,Element:ElementStub,HTMLElement:ElementStub});
  const cast=(e:ElementStub)=>e as unknown as HTMLElement;
  setTooltip(cast(button),'聚焦同事','N');
  const normalTips=attachTooltips(cast(normal));
  const drawer=new QuietLiveToolbar(dialog as unknown as HTMLDialogElement,cast(toolbar));
  try{await run({normal,body,dialog,toolbar,button,drawer,win});}
  finally{drawer.dispose();normalTips.dispose();keys.forEach((k,i)=>{g[k]=saved[i];});}
}
const getTip=(inside:ElementStub)=>inside.children.find(c=>c.getAttribute('role')==='tooltip');

test('live hover uses a tooltip in the modal top layer after the original toolbar moves outside #app',async()=>{
  await withLiveToolbar(async({normal,body,dialog,toolbar,button,drawer})=>{
    let actions=0;button.addEventListener('click',()=>actions++);
    assert.ok(getTip(body));
    assert.equal(getTip(dialog),undefined);
    drawer.mount('zh-CN');
    assert.equal(normal.contains(toolbar),false);
    const tip=getTip(dialog);
    assert.ok(tip);
    dialog.children[0].fire('pointermove');
    toolbar.parentNode!.fire('mouseover',{target:button});
    await new Promise(r=>setTimeout(r,TOOLTIP_HOVER_DELAY_MS+20));
    assert.equal(tip.getAttribute('aria-hidden'),'false');
    assert.equal(tip.children[0].textContent,'聚焦同事');
    assert.equal(tip.children[1].textContent,'N');
    assert.equal(actions,0);
    drawer.unmount();
    assert.equal(getTip(dialog),undefined);
    assert.ok(normal.contains(toolbar));
    normal.fire('focusin',{target:button});
    assert.equal(getTip(body)?.children[0].textContent,'聚焦同事');
  });
});

test('live focus reveals hints, language changes clear stale copy, and pointer actions or focus loss hide the hint',async()=>{
  await withLiveToolbar(({dialog,toolbar,button,drawer,win})=>{
    drawer.mount('zh-CN');
    dialog.children[0].fire('pointermove');
    const eventScope=toolbar.parentNode!,tip=getTip(dialog);
    assert.ok(tip);
    eventScope.fire('focusin',{target:button});
    assert.equal(tip.children[0].textContent,'聚焦同事');
    drawer.setLocale('zh-CN');
    assert.equal(tip.getAttribute('aria-hidden'),'false');
    drawer.setLocale('ko');
    assert.equal(tip.getAttribute('aria-hidden'),'true');
    assert.equal(tip.children[0].textContent,'');
    setTooltip(button as unknown as HTMLElement,'동료 확대','N');
    eventScope.fire('focusin',{target:button});
    assert.equal(tip.children[0].textContent,'동료 확대');
    eventScope.fire('pointerdown',{target:button});
    assert.equal(tip.getAttribute('aria-hidden'),'true');
    eventScope.fire('focusin',{target:button});
    win.fire('blur');
    assert.equal(tip.getAttribute('aria-hidden'),'true');
  });
});

test('the real toolbar reports all pictured tool names, keys and toggle states in zh-CN, en and ko',async()=>{
  await withLiveToolbar(()=>{
    const noop=()=>{};
    const handlers:ToolbarChromeHandlers={
      onSelectTheme:noop,onToggleViewMode:noop,onToggleRoam:noop,onToggleBroadcast:noop,onLiveScene:noop,
      onLiveConsole:noop,onCycleAtmosphere:noop,onCycleWeather:noop,onCycleSound:noop,onFocusSpotlight:noop,
      onToggleCollab:noop,onToggleZones:noop,onToggleCreatorStudio:noop,onTakePhoto:noop,onToggleReport:noop,
      onToggleRaid:noop,onToggleTheater:noop,onToggleRedact:noop,onToggleLanguage:noop,onToggleDemo:noop,
      onToggleHelp:noop,onRefresh:noop,
    };
    const st:Omit<ToolbarSyncState,'locale'>={
      mode:'editor',themeId:'startup_office',atmosphereMode:'auto',weatherMode:'auto',soundMode:'off',viewMode:'office',
      redactMode:false,demoMode:false,roaming:false,showCollabNetwork:false,zonesActive:false,creatorOpen:false,
      reportOpen:false,shortcutsOpen:false,connected:true,retryAfterSecs:null,botCount:1,
    };
    const bar=createToolbarChrome('editor','zh-CN',handlers);
    const keys=[
      [bar.viewModeBtn,'G'],[bar.roamBtn,'V'],[bar.broadcastBtn,'B'],[bar.focusBtn,'N'],[bar.collabBtn,'C'],[bar.zonesBtn,'Z'],
      [bar.studioBtn,'U'],[bar.photoBtn,'P'],[bar.reportBtn,'I'],[bar.raidBtn,'X'],[bar.theaterBtn,'Y'],[bar.redactBtn,'R'],
      [bar.demoBtn,'D'],[bar.helpBtn,'?'],[bar.soundBtn,'M'],[bar.atmoBtn,'A'],[bar.weatherBtn,'W'],
    ] as const;
    for(const locale of ['zh-CN','en','ko','zh-CN'] as const){
      syncToolbarChrome(bar,{...st,locale});
      for(const [button,key] of keys){
        const hint=button.getAttribute('data-bw-tip')??'',name=button.getAttribute('aria-label')??'';
        assert.ok(hint&&name);
        assert.deepEqual(foreignScripts(locale,hint+' '+name),[]);
        assert.equal(button.getAttribute('data-bw-kbd'),key);
        assert.equal(button.getAttribute('aria-keyshortcuts'),key==='?'?'Shift+/':key);
      }
      const before=bar.collabBtn.getAttribute('data-bw-tip');
      assert.equal(bar.collabBtn.getAttribute('aria-pressed'),'false');
      syncToolbarChrome(bar,{...st,locale,showCollabNetwork:true,redactMode:true,roaming:true,creatorOpen:true,raidActive:true});
      assert.equal(bar.collabBtn.getAttribute('aria-pressed'),'true');
      assert.notEqual(bar.collabBtn.getAttribute('data-bw-tip'),before);
      assert.equal(bar.redactBtn.getAttribute('aria-pressed'),'true');
      assert.equal(bar.roamBtn.getAttribute('aria-pressed'),'true');
      assert.equal(bar.studioBtn.getAttribute('aria-expanded'),'true');
      assert.equal(bar.raidBtn.getAttribute('aria-expanded'),'false');
    }
  });
});

test('the capture still mounts only a read-only painter, not the operator control/tooltip portal',()=>{
  const output=readFileSync(new URL('../live-output/capture-entry.ts',import.meta.url),'utf8');
  const html=readFileSync(new URL('../live-output/index.html',import.meta.url),'utf8');
  assert.match(output,/new LiveScenePainter\(canvas,true,false,undefined,resolution,\(ref,signal\)=>readCaptureArtifactMedia\(ref,key,signal\)\)/);
  assert.doesNotMatch(output+html,/attachTooltips|QuietLiveToolbar|data-bw-tip|bw-live-toolbar|CaptureResolutionPicker/);
});
