import {OfficeLife} from '../shared/office-life.ts';
import {assert,test} from 'orca/testing';
import {OfficeMenu} from '../shared/office-menu.ts';
import {OFFICE_MENU_STRINGS as menuText} from '../shared/i18n-office-menu.ts';
import {MotionDirector} from '../shared/motion.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {createEmptySnapshot,type BotWorldStatePayload,type UiLocale,type BotState} from './types.ts';

class Element {
  children:Element[]=[];
  attrs:Record<string,string>={};
  value='';textContent='';title='';placeholder='';open=false;
  constructor(public tag:string){}
  append(...els:Element[]){this.children.push(...els);}
  appendChild(el:Element){this.append(el);}
  replaceChildren(...els:Element[]){this.children=els;}
  add(el:Element){this.append(el);}
  get options(){return this.children;}
  addEventListener(){}
  focus(){}
  close(){this.open=false;}
  showModal(){this.open=true;}
  setAttribute(k:string,v:string){this.attrs[k]=v;}
  all():Element[]{return [this,...this.children.flatMap(c=>c.all())];}
  contains(el:Element){return this.all().includes(el);}
  find(tag:string,text?:string){
    const result=this.all().find(e=>e.tag===tag && (!text||text===e.textContent));
    if(!result)throw Error('Missing '+tag+' '+text);
    return result;
  }
  onclick!:()=>Promise<void>;
  oninput!:()=>void;
}
function world(){
  const snapshot=createEmptySnapshot();
  snapshot.runtime.connected=true;snapshot.initialSyncComplete=true;
  for(const id of ['Assistant','Security']){
    snapshot.botOrder.push(id);
    snapshot.bots[id]={id,name:id,status:{kind:'Idle'},homeChatId:id} as BotState;
  }
  return snapshot;
}

test('changing language preserves the selected contact, draft, review and pending receipt without sending twice',async()=>{
  const g=globalThis as Record<string,unknown>;
  const saved={Node:g.Node,document:g.document,Option:g.Option};
  g.Node=Element;
  g.document={createElement:(tag:string)=>new Element(tag)};
  g.Option=class extends Element {
    constructor(text:string,id:string){super('option');this.textContent=text;this.value=id;}
  };
  try{
    const snapshot=world(),motion=new MotionDirector();
    motion.syncLayout(snapshot,getThemeConfig('startup_office'));
    const context={snapshot,locale:'zh-CN' as UiLocale,demo:false,redact:false,
      payload:{allowQuickSend:true,ownerContacts:[{botId:'Assistant',count:2}]} as BotWorldStatePayload};
    const sent:string[][]=[],toasts:string[]=[];
    const menu=new OfficeMenu({state:()=>context,motion,render(){},home(){},toast:t=>toasts.push(t),
      send:async(ids,msg)=>{sent.push([...ids,msg]);return {accepted:[],unconfirmed:ids};}});
    const root=menu.root as unknown as Element;
    const click=(text:string)=>root.find('button',text).onclick();
    const switchTo=(locale:UiLocale)=>{context.locale=locale;menu.refresh();};
    const zh=menuText['zh-CN'],en=menuText.en,ko=menuText.ko;
    menu.refresh();
    click(zh.title);
    click(zh.talk);
    switchTo('ko');
    assert.equal(root.find('select').attrs['aria-label'],ko.contacts);
    assert.equal(root.find('button',ko.smoke).title,ko.smoke);
    click(ko.dispatch);
    const body=root.find('textarea');
    body.value='Test 123';
    body.oninput();
    switchTo('en');
    assert.ok(menu.open);
    assert.equal(root.find('select').value,'Assistant');
    assert.equal(root.find('dialog').attrs['aria-label'],en.title);
    assert.equal(root.find('textarea').placeholder,en.placeholder);
    assert.equal(root.find('textarea').value,'Test 123');
    click(en.review);
    const stale=root.find('button',en.confirm);
    switchTo('zh-CN');
    assert.equal(root.find('pre').textContent,'Test 123');
    assert.ok(root.find('h3').textContent.includes(zh.recipients));
    await stale.onclick();
    assert.equal(sent.length,0);
    const pending=click(zh.confirm);
    switchTo('ko');
    assert.equal(root.find('p').textContent,ko.sending);
    await pending;
    assert.deepEqual(sent,[['Assistant','Security','Test 123']]);
    assert.ok(toasts[0].includes(ko.unconfirmed));
    switchTo('en');
    assert.ok(root.all().some(n=>n.textContent.includes(en.unconfirmed)));
  }finally{Object.assign(g,saved);}
});

test('local briefing signals work in each language without sending a message',()=>{
  for(const [name,subject] of [['小助理','全员通知'],['Personal assistant','All-hands briefing'],['개인 비서','전체 공지']]){
    const snapshot=world(),motion=new MotionDirector();
    snapshot.bots.Assistant.name=name;
    motion.syncLayout(snapshot,getThemeConfig('startup_office'));
    const life=new OfficeLife();
    life.observe([{kind:'Handoff',from:{kind:'Bot',botId:'Assistant',botName:name},
      to:{kind:'Bot',botId:'Security',botName:'Security'},messageId:'local',subject}],snapshot,motion,1);
    assert.equal(life.party?.kind,'dispatch');
  }
});
