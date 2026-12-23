import {RHYTHM_COPY} from './i18n-rhythm-practice.ts';
import {RHYTHM_LEVELS,RhythmRound,type RhythmResult} from './rhythm-engine.ts';
import {RhythmHistory,sortRhythmProfiles,RHYTHM_STORAGE_KEY,type BoardSort,type ProfileKind,type RhythmStorage} from './rhythm-history.ts';
import {RhythmAudio} from './rhythm-audio.ts';
import type {UiLocale} from '../src/types.ts';

const sortKeys:readonly BoardSort[]=['practice','rounds','level','score','combo'];
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',text=''):HTMLElementTagNameMap[K]=>{
  const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;
};
const button=(text:string,fn:(e:MouseEvent)=>void,style='')=>{
  const el=make('button',style,text);el.type='button';el.addEventListener('click',ev=>{if(ev.isTrusted)fn(ev);});return el;
};
function storage():RhythmStorage|undefined{try{return window.localStorage;}catch{return undefined;}}
type Copy=typeof RHYTHM_COPY[UiLocale];
type Screen='levels'|'history'|'round'|'result';
type Options={allowed:()=>boolean;canSound:()=>Promise<boolean>;onVisible?:(open:boolean)=>void;clock?:()=>number;history?:RhythmHistory;audio?:RhythmAudio};
type RoundUi={
  timer:HTMLElement;meter:HTMLProgressElement;next:HTMLElement;signal:HTMLElement;arc:HTMLElement;lane:HTMLElement;notes:HTMLElement[];
  stats:HTMLElement[];grip:HTMLButtonElement;flow:HTMLProgressElement;response:HTMLElement;paused:HTMLElement;pause:HTMLButtonElement;resume:HTMLButtonElement;
};
let roundSequence=0;
const nextId=()=>Date.now().toString(36)+'-'+(++roundSequence).toString(36)+'-'+Math.random().toString(36).slice(2,10);
const fmt=(ms:number)=>Math.ceil(Math.max(0,ms)/1000).toString().padStart(2,'0');
const timing=(ms:number)=>Math.floor(ms/60_000)+':'+Math.floor(ms/1000%60).toString().padStart(2,'0');
const tip=(text:string)=>make('p','bw-rhythm-tip',text);

export class RhythmPractice{
  readonly dialog:HTMLDialogElement;
  private head:HTMLElement;
  private body:HTMLElement;
  private audio:RhythmAudio;
  private history:RhythmHistory|null=null;
  private locale:UiLocale='zh-CN';
  private screen:Screen='levels';
  private level=0;
  private sort:BoardSort='practice';
  private boardKind:ProfileKind='human';
  private round:RhythmRound|null=null;
  private roundUi:RoundUi|null=null;
  private roundId='';
  private playingId='me';
  private archived=false;
  private savedRound=false;
  private frame=0;
  private lastFrame:number|null=null;
  private heardPress=-1;
  private heardRelease=-1;
  private heardJudge=0;
  private shownJudge=0;
  private requestedSound=false;
  private audioSafe=false;
  private audioFailed=false;
  private soundInFlight=false;
  private soundPoll:ReturnType<typeof setInterval>|null=null;
  private refreshGeneration=0;
  private anchor:HTMLElement|null=null;
  private warning='';
  private nameDraft='';
  private newKind:ProfileKind='human';
  private confirm:'reset'|'remove'|null=null;
  private media:MediaQueryList|null=null;
  private inputKeys=new Set<string>();
  private contactPointer:number|null=null;
  private active=false;
  constructor(private options:Options){
    this.audio=options.audio??new RhythmAudio();
    this.dialog=make('dialog','bw-rhythm-dialog');this.dialog.setAttribute('aria-labelledby','bw-rhythm-title');
    this.head=make('header','bw-rhythm-head');this.body=make('section','bw-rhythm-body');this.dialog.append(this.head,this.body);
    this.dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(this.screen==='round'&&this.roundUi&&!this.roundUi.paused.hidden)this.close();else if(this.screen==='round')this.pause();else this.close();});
    this.dialog.addEventListener('close',()=>{if(this.active)this.close();});
    this.dialog.addEventListener('click',ev=>{if(ev.target===this.dialog&&ev.isTrusted)this.close();});
    this.media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
    this.media?.addEventListener('change',this.motion);
    window.addEventListener('blur',this.onBlur);
    window.addEventListener('keydown',this.keyDown,true);
    window.addEventListener('keyup',this.keyUp,true);
    window.addEventListener('pagehide',this.onPageHide);
    window.addEventListener('storage',this.onStorage);
    document.addEventListener('visibilitychange',this.onVisibility);
  }
  get isOpen(){return this.active;}
  private get copy():Copy{return RHYTHM_COPY[this.locale];}
  private get store(){return this.history??(this.history=this.options.history??new RhythmHistory(storage()));}
  private now(){return this.options.clock?.()??performance.now();}
  open(locale:UiLocale,anchor:HTMLElement,event:MouseEvent){
    if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.options.allowed())return false;
    if(this.active){this.close();return true;}
    this.locale=locale;this.anchor=anchor;this.active=true;this.screen='levels';this.warning='';this.confirm=null;
    this.requestedSound=this.audioSafe=this.audioFailed=this.soundInFlight=false;this.refreshGeneration++;
    this.store.refresh();this.adjustLevel();
    document.body.append(this.dialog);this.render();
    try{this.dialog.showModal();}catch{this.close(false);return false;}
    anchor.setAttribute('aria-expanded','true');
    this.options.onVisible?.(true);this.focusScreen();
    void this.checkSound();
    return true;
  }
  setLocale(locale:UiLocale){
    if(this.locale===locale)return;this.locale=locale;
    if(this.active){if(this.screen==='round')this.pause();this.render();}
  }
  sync(){
    if(this.active&&!this.options.allowed())this.close(false);
  }
  close(focus=true){
    if(!this.active)return;
    this.active=false;this.refreshGeneration++;this.soundInFlight=false;
    this.abortFrame();this.audio.stop();this.clearSoundPoll();this.round=null;this.roundUi=null;this.confirm=null;
    if(this.dialog.open)this.dialog.close();
    this.body.replaceChildren();this.head.replaceChildren();this.dialog.remove();
    const anchor=this.anchor;this.anchor=null;
    anchor?.setAttribute('aria-expanded','false');this.options.onVisible?.(false);
    if(focus&&anchor?.isConnected)anchor.focus({preventScroll:true});
  }
  dispose(){
    this.close(false);this.audio.dispose();this.media?.removeEventListener('change',this.motion);
    window.removeEventListener('blur',this.onBlur);window.removeEventListener('keydown',this.keyDown,true);
    window.removeEventListener('keyup',this.keyUp,true);window.removeEventListener('pagehide',this.onPageHide);
    window.removeEventListener('storage',this.onStorage);document.removeEventListener('visibilitychange',this.onVisibility);
  }
  private readonly motion=()=>{
    this.dialog.dataset.reduced=this.media?.matches?'true':'false';
    if(this.active&&this.screen==='round')this.paintRound(this.now());
  };
  private readonly onBlur=()=>{if(this.active){this.pause();this.audio.stop();this.updateSoundLabel();}};
  private readonly onVisibility=()=>{if(this.active&&document.hidden)this.onBlur();};
  private readonly onPageHide=()=>this.close(false);
  private readonly onStorage=(ev:StorageEvent)=>{
    if(this.active&&(ev.key===RHYTHM_STORAGE_KEY||ev.key===null)){
      this.store.refresh();
      if(this.screen==='levels'||this.screen==='history'){this.adjustLevel();this.render();}
    }
  };
  private foreground(){return this.active&&!document.hidden&&document.hasFocus()&&this.options.allowed();}
  private soundGuard(){return this.foreground()&&this.requestedSound&&this.audioSafe;}
  private clearSoundPoll(){if(this.soundPoll!==null){clearInterval(this.soundPoll);this.soundPoll=null;}}
  private async checkSound(){
    if(!this.active||this.soundInFlight)return;
    const generation=this.refreshGeneration;this.soundInFlight=true;
    let safe=false;
    try{safe=await this.options.canSound();}catch{}
    if(!this.active||generation!==this.refreshGeneration)return;
    this.soundInFlight=false;this.audioSafe=safe;
    if(!safe){this.audio.stop();this.requestedSound=false;this.clearSoundPoll();}
    this.updateSoundLabel();
  }
  private async toggleSound(){
    if(!this.foreground())return;
    if(this.requestedSound){this.requestedSound=false;this.clearSoundPoll();this.audio.stop();this.updateSoundLabel();return;}
    if(!this.audioSafe){void this.checkSound();this.audioFailed=true;this.updateSoundLabel();return;}
    this.audioFailed=false;this.requestedSound=true;
    const started=await this.audio.enable(()=>this.soundGuard());
    if(!this.active)return;
    if(!started){this.audioFailed=true;this.requestedSound=false;this.clearSoundPoll();}
    else if(this.soundPoll===null)this.soundPoll=setInterval(()=>void this.checkSound(),2500);
    this.updateSoundLabel();
  }
  private updateSoundLabel(){
    const pair=this.head.querySelector<HTMLButtonElement>('[data-rhythm-sound]');
    const label=this.head.querySelector<HTMLElement>('[data-rhythm-mode]');
    if(pair){pair.textContent=this.requestedSound?this.copy.mute:this.copy.enableSound;pair.setAttribute('aria-pressed',String(this.requestedSound));}
    if(label)label.textContent=this.audio.ready?this.copy.soundOn:this.audioFailed?this.copy.soundLock:this.copy.soundOff;
  }
  private adjustLevel(){this.level=Math.min(this.level,this.store.highestUnlocked(this.store.data.selected));}
  private profileName(p:{name:string;id:string}){return p.id==='me'&&!p.name?this.copy.me:p.name;}
  private readonly keyDown=(ev:KeyboardEvent)=>{
    if(!this.foreground()||this.screen!=='round'||!this.roundUi||!this.round||this.round.automated||
      ev.metaKey||ev.altKey||ev.ctrlKey||ev.isComposing||!ev.isTrusted)return;
    // Use normal Tab/Enter for other controls; reserve Space only while the
    // grip has focus. J can be used from a noninteractive area.
    const target=ev.target as HTMLElement|null;
    const activeControl=target?.closest?.('input,textarea,select,button,[contenteditable]');
    const key=ev.code==='Space'||ev.key===' '?'space':ev.key.toLowerCase()==='j'?'j':'';
    if(!key||activeControl&&activeControl!==this.roundUi.grip||this.round.view(this.now()).phase!=='running')return;
    ev.preventDefault();ev.stopImmediatePropagation();
    if(ev.repeat||this.inputKeys.has(key))return;
    this.inputKeys.add(key);this.round.press(this.now(),'key-'+key);this.paintRound(this.now());
  };
  private readonly keyUp=(ev:KeyboardEvent)=>{
    const key=ev.code==='Space'||ev.key===' '?'space':ev.key.toLowerCase()==='j'?'j':'';
    if(!ev.isTrusted||!key||!this.inputKeys.delete(key))return;
    ev.preventDefault();ev.stopImmediatePropagation();
    this.round?.release(this.now(),'key-'+key);this.paintRound(this.now());
  };
  private focusScreen(){
    (this.screen==='round'&&!this.round?.automated?this.roundUi?.grip:this.body.querySelector<HTMLElement>('[data-rhythm-first]')??this.head.querySelector<HTMLElement>('button'))
      ?.focus({preventScroll:true});
  }
  private nav(screen:'levels'|'history'){
    this.round=null;this.roundUi=null;this.audio.stop();this.abortFrame();this.screen=screen;
    this.warning='';this.confirm=null;this.store.refresh();this.adjustLevel();this.render();this.focusScreen();
  }
  private start(level=this.level){
    if(!this.foreground())return;
    this.store.refresh();const p=this.store.profile(this.store.data.selected),chart=RHYTHM_LEVELS[level];
    if(!p||!chart||level>this.store.highestUnlocked(p.id))return;
    this.level=level;this.playingId=p.id;this.roundId=nextId();this.archived=this.savedRound=false;
    this.round=new RhythmRound(chart,this.now(),p.kind==='bot');this.screen='round';
    this.resetCue();this.render();this.focusScreen();
    if(this.requestedSound)void this.audio.enable(()=>this.soundGuard()).then(()=>this.updateSoundLabel());
    this.queueFrame();
  }
  private resetCue(){this.lastFrame=null;this.heardPress=this.heardRelease=-1;this.heardJudge=this.shownJudge=0;this.inputKeys.clear();this.contactPointer=null;}
  private abortFrame(){
    if(this.frame)cancelAnimationFrame(this.frame);
    this.frame=0;this.lastFrame=null;this.inputKeys.clear();this.contactPointer=null;
  }
  private pause(at=this.now()){
    if(!this.round||this.screen!=='round')return;
    // Do not count a long renderer suspension or a hidden timer gap.
    const sample=this.lastFrame!==null&&at-this.lastFrame>900?this.lastFrame:at;
    if(this.round.pause(sample)){
      this.abortFrame();this.audio.stop();this.paintRound(sample);
      if(this.foreground())this.roundUi?.resume.focus({preventScroll:true});
    }else if(this.round.result)this.finish(this.round.result);
  }
  private resume(){
    if(!this.foreground()||!this.round?.resume(this.now()))return;
    this.lastFrame=null;this.paintRound(this.now());this.focusScreen();
    if(this.requestedSound)void this.audio.enable(()=>this.soundGuard()).then(()=>this.updateSoundLabel());
    this.queueFrame();
  }
  private queueFrame(){
    if(this.frame||!this.active||this.screen!=='round')return;
    this.frame=requestAnimationFrame(()=>{
      this.frame=0;const now=this.now();
      if(!this.foreground()||this.lastFrame!==null&&now-this.lastFrame>900){this.pause(now);return;}
      this.lastFrame=now;
      if(this.paintRound(now))this.queueFrame();
    });
  }
  private render(){
    this.dialog.dataset.reduced=this.media?.matches?'true':'false';this.dialog.lang=this.locale;
    const c=this.copy;this.dialog.dataset.screen=this.screen;
    const title=make('h2','',c.title);title.id='bw-rhythm-title';
    const heading=make('div','bw-rhythm-heading');heading.append(make('p','bw-rhythm-kicker',c.tag),title);
    const headerTools=make('div','bw-rhythm-headtools');
    const close=button(c.close,()=>this.close(),'bw-rhythm-quiet');
    const sound=button(c.enableSound,()=>void this.toggleSound(),'bw-rhythm-quiet');sound.dataset.rhythmSound='1';
    const mode=make('span','bw-rhythm-chip');mode.dataset.rhythmMode='1';mode.setAttribute('role','status');
    headerTools.append(mode,sound,close);
    this.head.replaceChildren(heading,headerTools);this.updateSoundLabel();
    if(this.screen==='levels')this.renderLevels();
    else if(this.screen==='history')this.renderHistory();
    else if(this.screen==='round')this.renderRound();
    else this.renderResult();
  }
  private notice(){
    const c=this.copy,n=make('p','bw-rhythm-safety',c.safety);return n;
  }
  private navRow(back=false){
    const wrap=make('nav','bw-rhythm-nav'),a=this.copy;
    const status=make('span','bw-rhythm-chip',a.localOnly);
    const btn=button(back?a.back:a.rank,()=>this.nav(back?'levels':'history'),'bw-rhythm-quiet');
    btn.dataset.rhythmFirst='1';wrap.append(btn,status);return wrap;
  }
  private selectLabel(label:string,values:readonly {id:string;text:string}[],selected:string,onChange:(v:string)=>void){
    const wrap=make('label','bw-rhythm-field',label),select=make('select');
    for(const opt of values){const node=make('option','',opt.text);node.value=opt.id;select.append(node);}
    select.value=selected;select.addEventListener('change',ev=>{if(ev.isTrusted)onChange(select.value);});
    wrap.append(select);return wrap;
  }
  private renderLevels(){
    const c=this.copy,data=this.store.data,p=this.store.profile(data.selected)!;
    const grid=make('div','bw-rhythm-levels');
    const summary=make('section','bw-rhythm-level-guide');
    const banner=make('div','bw-rhythm-practice-block');banner.append(make('h3','',c.choose),make('p','',c.lead));
    const profiles=data.profiles.map(p=>({id:p.id,text:this.profileName(p)+(p.kind==='bot'?' · '+c.bot:'')}));
    const selector=this.selectLabel(c.profile,profiles,p.id,id=>{
      if(this.store.select(id)){this.adjustLevel();this.render();this.body.querySelector('select')?.focus({preventScroll:true});}
    });
    const max=this.store.highestUnlocked(p.id);
    for(const level of RHYTHM_LEVELS){
      const label=make('span','bw-rhythm-level-index',String(level.id+1).padStart(2,'0'));
      const tile=button('',()=>{this.level=level.id;this.render();this.body.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({preventScroll:true});},'bw-rhythm-level');
      tile.disabled=level.id>max;tile.setAttribute('aria-pressed',String(level.id===this.level));
      tile.append(label,make('strong','',c.level[level.id]),make('span','bw-rhythm-card-meta',timing(level.duration)+' · '+(tile.disabled?c.locked:p.levels[level.id].stars?'★'.repeat(p.levels[level.id].stars):c.unlocked)));
      grid.append(tile);
    }
    const launch=button(p.kind==='bot'?c.auto:c.start,()=>this.start(),'bw-rhythm-primary');
    summary.append(make('span','bw-rhythm-chip',p.kind==='bot'?c.bot:c.human),make('h3','',c.level[this.level]),make('p','',c.levelHelp[this.level]),launch);
    const foot=make('div','bw-rhythm-footnote');
    foot.append(tip(c.keys));if(this.media?.matches)foot.append(tip(c.textMode));
    this.body.replaceChildren(this.navRow(),banner,this.notice(),selector,grid,summary,foot);
    this.renderPersistence();
  }
  private renderPersistence(){
    const c=this.copy;
    if(this.store.persistence!=='durable')this.body.append(tip(this.store.persistence==='damaged'?c.damaged:c.offline));
  }
  private renderHistory(){
    const c=this.copy,data=this.store.data,current=this.store.profile(data.selected)!;
    const byName:Record<BoardSort,string>={practice:c.practice,rounds:c.rounds,level:c.top,score:c.score,combo:c.best};
    const sort=this.selectLabel(c.sort,sortKeys.map(id=>({id,text:byName[id]})),this.sort,value=>{if(sortKeys.includes(value as BoardSort)){this.sort=value as BoardSort;this.render();this.body.querySelector<HTMLSelectElement>('select')?.focus();}});
    const tabbar=make('div','bw-rhythm-board-tabs');
    for(const kind of ['human','bot'] as const){
      const tab=button(kind==='human'?c.human:c.botBoard,()=>{this.boardKind=kind;this.render();this.body.querySelector<HTMLElement>('.bw-rhythm-board-tabs [aria-pressed="true"]')?.focus();},'bw-rhythm-quiet');
      tab.setAttribute('aria-pressed',String(this.boardKind===kind));tabbar.append(tab);
    }
    const table=make('table','bw-rhythm-board');table.setAttribute('aria-label',this.boardKind==='human'?c.human:c.botBoard);
    const head=make('thead'),tr=make('tr');
    for(const label of [c.profile,c.practice,c.rounds,c.top,c.score,c.best])tr.append(make('th','',label));head.append(tr);table.append(head);
    const body=make('tbody');
    for(const [index,p] of sortRhythmProfiles(data,this.sort,this.boardKind).entries()){
      const r=make('tr'),name=make('th','');name.scope='row';
      name.append(make('span','bw-rhythm-rank-index',String(index+1).padStart(2,'0')),make('span','',this.profileName(p)));
      if(p.kind==='bot')name.append(make('small','bw-rhythm-test-tag',c.bot));
      r.append(name);
      for(const value of [timing(p.practiceMs),p.rounds,p.topLevel||c.emptyTime,p.bestScore,p.bestCombo])r.append(make('td','',String(value)));
      body.append(r);
    }
    table.append(body);const scroll=make('div','bw-rhythm-board-wrap');scroll.append(table);
    const form=make('section','bw-rhythm-profile-edit');
    const target=this.selectLabel(c.profile,data.profiles.map(p=>({id:p.id,text:this.profileName(p)+(p.kind==='bot'?' · '+c.bot:'')})),current.id,id=>{
      if(this.store.select(id)){this.nameDraft='';this.confirm=null;this.render();this.body.querySelector<HTMLSelectElement>('.bw-rhythm-profile-edit select')?.focus();}
    });
    const nameLabel=make('label','bw-rhythm-field',c.nick),name=make('input');name.type='text';name.maxLength=28;
    name.placeholder=c.nickname;name.autocomplete='off';name.spellcheck=false;name.value=this.nameDraft;
    name.addEventListener('input',()=>{this.nameDraft=name.value;});nameLabel.append(name);
    const kind=this.selectLabel(c.add,[{id:'human',text:c.human},{id:'bot',text:c.bot}],this.newKind,k=>{this.newKind=k==='bot'?'bot':'human';});
    const controls=make('div','bw-rhythm-inline');
    const act=(op:'add'|'rename')=>{
      const ok=op==='add'?this.store.add(name.value,this.newKind):this.store.rename(current.id,name.value);
      this.warning=ok?c.saved:op==='add'&&this.store.data.profiles.length>=16?c.limit:c.badName;
      if(ok){this.boardKind=op==='add'?this.newKind:current.kind;this.nameDraft='';}
      this.confirm=null;this.render();this.body.querySelector<HTMLElement>('.bw-rhythm-profile-edit input')?.focus();
    };
    const danger=(operation:'remove'|'reset')=>{
      if(this.confirm!==operation){this.confirm=operation;this.warning='';this.render();this.body.querySelector<HTMLElement>('[data-rhythm-danger]')?.focus();return;}
      if(operation==='reset')this.store.reset();else this.store.remove(current.id);
      this.confirm=null;this.nameDraft='';this.warning='';this.render();this.focusScreen();
    };
    controls.append(button(c.add,()=>act('add'),'bw-rhythm-primary'),button(c.rename,()=>act('rename'),'bw-rhythm-quiet'));
    const dangerBar=make('div','bw-rhythm-inline');
    if(!this.confirm){
      if(current.id!=='me')dangerBar.append(button(c.remove,()=>danger('remove'),'bw-rhythm-quiet'));
      dangerBar.append(button(c.reset,()=>danger('reset'),'bw-rhythm-quiet'));
    }else{
      const final=button(this.confirm==='reset'?c.confirmReset:c.confirmRemove,()=>danger(this.confirm!),'bw-rhythm-danger');
      final.dataset.rhythmDanger='1';dangerBar.append(final,button(c.cancel,()=>{this.confirm=null;this.render();this.focusScreen();},'bw-rhythm-quiet'));
    }
    form.append(target,nameLabel,kind,controls,dangerBar);
    const msg=make('p','bw-rhythm-tip',this.warning);msg.setAttribute('role','status');form.append(msg);
    this.body.replaceChildren(this.navRow(true),tabbar,sort,scroll,tip(c.privacy),form);this.renderPersistence();
  }
  private renderRound(){
    const c=this.copy,r=this.round!;
    const h=make('div','bw-rhythm-round-top'),timer=make('strong','bw-rhythm-number'),meter=make('progress','bw-rhythm-meter');meter.max=r.level.duration;meter.setAttribute('aria-label',c.timer);
    const heading=make('div');heading.append(make('span','bw-rhythm-kicker',c.selectLevel+' '+(r.level.id+1)),make('h3','',c.level[r.level.id]));
    if(r.automated)heading.append(make('span','bw-rhythm-test-tag',c.bot));
    const label=make('div','bw-rhythm-time');label.append(make('span','bw-rhythm-kicker',c.timer),timer);h.append(heading,label);
    const arena=make('div','bw-rhythm-arena'),arc=make('div','bw-rhythm-arc'),signal=make('strong','bw-rhythm-signal'),next=make('p','bw-rhythm-next');
    arc.setAttribute('aria-hidden','true');arena.append(arc,signal,next);
    const lane=make('div','bw-rhythm-lane');lane.setAttribute('aria-hidden','true');lane.append(make('i','bw-rhythm-hitline'));
    const notes=Array.from({length:6},()=>make('b','bw-rhythm-note'));lane.append(...notes);arena.append(lane);
    const grip=button(c.press,()=>{},'bw-rhythm-grip');grip.setAttribute('aria-keyshortcuts','Space J');grip.hidden=r.automated;
    grip.addEventListener('pointerdown',e=>{
      if(!e.isTrusted||!this.foreground()||e.button!==0||this.contactPointer!==null||r.view(this.now()).phase!=='running')return;
      e.preventDefault();grip.focus({preventScroll:true});this.contactPointer=e.pointerId;
      try{grip.setPointerCapture(e.pointerId);}catch{}
      r.press(this.now(),'pointer-'+e.pointerId);this.paintRound(this.now());
    });
    grip.addEventListener('pointerup',e=>{
      if(!e.isTrusted||this.contactPointer!==e.pointerId)return;
      e.preventDefault();this.contactPointer=null;
      r.release(this.now(),'pointer-'+e.pointerId);this.paintRound(this.now());
    });
    const cancel=(e:PointerEvent)=>{
      if(this.contactPointer!==e.pointerId)return;
      this.contactPointer=null;r.cancel('pointer-'+e.pointerId);this.paintRound(this.now());
    };
    grip.addEventListener('pointercancel',cancel);grip.addEventListener('lostpointercapture',cancel);
    const flow=make('progress','bw-rhythm-flow');flow.max=1;flow.setAttribute('aria-label',c.flow);flow.hidden=true;
    const statGrid=make('div','bw-rhythm-stats'),stats=[c.score,c.combo,c.hitCount,c.missCount].map(s=>{
      const pair=make('div'),n=make('strong','bw-rhythm-number','0');pair.append(make('small','',s),n);statGrid.append(pair);return n;
    });
    const response=make('p','bw-rhythm-response');response.setAttribute('role','status');
    const controls=make('div','bw-rhythm-inline'),pause=button(c.pause,()=>this.pause(),'bw-rhythm-quiet');
    const restart=button(c.restart,()=>this.start(r.level.id),'bw-rhythm-quiet');
    const stop=button(c.abandon,()=>this.nav('levels'),'bw-rhythm-quiet');
    controls.append(pause,restart,stop);
    const paused=make('section','bw-rhythm-paused'),resume=button(c.resume,()=>this.resume(),'bw-rhythm-primary');
    resume.dataset.rhythmFirst='1';
    paused.append(make('strong','',c.paused),tip(c.pauseSafe),resume);paused.hidden=true;
    this.roundUi={timer,meter,next,signal,arc,lane,notes,stats,grip,flow,response,paused,pause,resume};
    this.body.replaceChildren(h,meter,arena,grip,flow,statGrid,response,paused,controls,this.notice());
    this.paintRound(this.now());
  }
  private paintRound(now:number):boolean{
    const r=this.round,ui=this.roundUi,c=this.copy;
    if(!r||!ui||this.screen!=='round')return false;
    const v=r.view(now);if(r.result){this.finish(r.result);return false;}
    const cue=r.level.cues[v.cueIndex],paused=v.phase==='paused';
    ui.paused.hidden=!paused;ui.pause.disabled=paused;ui.grip.disabled=paused;
    ui.timer.textContent=fmt(v.remaining)+'s';ui.meter.value=v.elapsed;
    const needRelease=cue&&v.holding&&v.elapsed>=cue.end-r.level.releaseWindow*.45;
    const pressed=v.holding?'hold':cue&&v.elapsed>=cue.start-r.level.pressWindow?'hold':'relax';
    const state=paused?'ready':needRelease?'release':pressed;
    ui.arc.dataset.signal=state;ui.signal.textContent=c[state];
    ui.grip.dataset.holding=String(v.holding);
    ui.next.textContent=cue?c.selectLevel+' '+(r.level.id+1)+' · '+(v.cueIndex+1)+' / '+r.level.cues.length+
      (state==='relax'?' · '+Math.max(0,(cue.start-v.elapsed)/1000).toFixed(1)+'s':''):'';
    ui.flow.hidden=!(cue?.flow&&(v.holding||!!cue&&Math.abs(cue.start-v.elapsed)<r.level.pressWindow));ui.flow.value=v.flow;
    ui.lane.hidden=!!this.media?.matches;
    if(!ui.lane.hidden){
      const span=4200;
      ui.notes.forEach((note,n)=>{
        const next=r.level.cues[v.cueIndex+n];
        if(!next||next.start-v.elapsed>span){note.hidden=true;return;}
        note.hidden=false;note.dataset.flow=String(next.flow);
        const left=22+(next.start-v.elapsed)*64/span;
        note.style.left=Math.max(0,left)+'%';
        note.style.width=Math.min(98,Math.max(2,left<0?((next.end-v.elapsed)*64/span+22):(next.end-next.start)*64/span))+'%';
      });
    }
    for(const [i,n] of [v.score,v.combo,v.hits,v.misses].entries())ui.stats[i].textContent=String(n);
    if(v.judgement!==this.shownJudge){
      this.shownJudge=v.judgement;ui.response.textContent=v.judge?c[v.judge]:'';
      ui.response.dataset.judge=v.judge??'';
    }
    if(!paused&&cue&&this.audio.ready){
      if(v.elapsed>=cue.start&&this.heardPress!==v.cueIndex){this.heardPress=v.cueIndex;this.audio.play(r.level.style,'cue',v.cueIndex);}
      if(v.elapsed>=cue.end&&this.heardRelease!==v.cueIndex){this.heardRelease=v.cueIndex;this.audio.play(r.level.style,'release',v.cueIndex);}
      if(v.judgement!==this.heardJudge){this.heardJudge=v.judgement;if(v.judge==='hit'||v.judge==='miss')this.audio.play(r.level.style,v.judge,v.cueIndex);}
    }
    return !paused;
  }
  private finish(result:RhythmResult){
    if(this.screen!=='round')return;
    if(!this.archived){this.archived=true;this.savedRound=this.store.record(this.playingId,this.roundId,result);}
    this.abortFrame();this.audio.stop();this.screen='result';this.roundUi=null;this.render();this.focusScreen();
  }
  private renderResult(){
    const r=this.round?.result,c=this.copy;
    if(!r){this.nav('levels');return;}
    const hero=make('div','bw-rhythm-scorehero');hero.append(make('p','bw-rhythm-kicker',c.result),make('h3','',c.stars[r.stars]));
    const stars=make('p','bw-rhythm-stars','★'.repeat(r.stars)+'☆'.repeat(3-r.stars));
    stars.setAttribute('aria-label',String(r.stars)+' / 3');hero.append(stars);
    if(r.crown)hero.append(make('div','bw-rhythm-crown','♛ '+c.crown));
    if(r.automated)hero.append(make('span','bw-rhythm-test-tag',c.bot));
    const stats=make('div','bw-rhythm-stats');
    for(const [title,value] of [[c.score,r.score],[c.marks,r.hits+' / '+(r.total-r.hits)],[c.best,r.longestCombo],[c.practice,timing(r.effectiveMs)]]){
      const item=make('div');item.append(make('small','',String(title)),make('strong','bw-rhythm-number',String(value)));stats.append(item);
    }
    const row=make('div','bw-rhythm-inline'),again=button(c.retry,()=>this.start(r.level),'bw-rhythm-primary');
    again.dataset.rhythmFirst='1';row.append(again);
    if(r.level+1<RHYTHM_LEVELS.length&&this.store.highestUnlocked(this.playingId)>r.level)row.append(button(c.next,()=>this.start(r.level+1),'bw-rhythm-quiet'));
    row.append(button(c.back,()=>this.nav('levels'),'bw-rhythm-quiet'),button(c.rank,()=>this.nav('history'),'bw-rhythm-quiet'));
    this.body.replaceChildren(hero,stats,tip(c.details+': '+r.flows+' / '+(r.longestHoldMs/1000).toFixed(1)+'s'),
      tip((this.savedRound?c.finished:c.notSaved)+(r.effectiveMs?'':' '+c.zero)),row,this.notice());
    this.renderPersistence();
  }
}
