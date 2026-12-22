type Help=Readonly<{label:string;detail:string}>;
let nextId=0;
/** A small operator-only DOM label anchored to the player. It never reads
 * settings, navigates, starts a bridge or appears in the read-only canvas. */
export class QqRecordStatusHint{
 private root:HTMLDivElement|null=null;
 private button:HTMLButtonElement|null=null;
 private card:HTMLDivElement|null=null;
 private detail='';
 private label='';
 private placement='';
 private expanded=false;
 constructor(private readonly canvas:HTMLCanvasElement){}
 private mount(){
  const host=this.canvas.parentElement,doc=this.canvas.ownerDocument;
  if(!host||!doc)return false;
  if(this.root?.parentElement===host)return true;
  if(this.root){host.append(this.root);return true;}
  const root=this.root=doc.createElement('div'),button=this.button=doc.createElement('button'),card=this.card=doc.createElement('div');
  root.className='bw-qq-record-help';
  button.type='button';button.textContent='i';
  card.id='bw-qq-record-note-'+(++nextId);card.className='bw-qq-record-note';card.hidden=true;
  card.setAttribute('role','tooltip');button.setAttribute('aria-describedby',card.id);
  button.setAttribute('aria-controls',card.id);button.setAttribute('aria-expanded','false');
  root.append(button,card);host.append(root);
  button.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse')this.open(true);});
  button.addEventListener('pointerleave',()=>{if(doc.activeElement!==button)this.open(false);});
  button.addEventListener('focus',()=>this.open(true));
  button.addEventListener('blur',()=>this.open(false));
  button.addEventListener('click',ev=>{if(ev.isTrusted)this.open(true);});
  button.addEventListener('keydown',ev=>{
   if(ev.key==='Escape'&&this.expanded){ev.preventDefault();ev.stopPropagation();this.open(false);}
  });
  return true;
 }
 private open(expanded:boolean){
  if(!this.root||this.root.hidden||!this.card||!this.button||this.expanded===expanded)return;
  this.expanded=expanded;this.card.hidden=!expanded;this.button.setAttribute('aria-expanded',String(expanded));
 }
 hide(){
  if(this.root&&!this.root.hidden){this.open(false);this.root.hidden=true;this.placement='';}
 }
 place(help:Help|null,x:number,y:number,width:number,height:number){
  if(!help||x<14||y<14||x>width-14||y>height-14){this.hide();return;}
  if(!this.mount())return;
  const root=this.root!,button=this.button!,card=this.card!;
  if(help.label!==this.label){button.setAttribute('aria-label',help.label);this.label=help.label;}
  if(help.detail!==this.detail){card.textContent=help.detail;this.detail=help.detail;}
  const key=Math.round(x)+':'+Math.round(y)+':'+Math.round(width)+':'+Math.round(height);
  if(key!==this.placement){
   const box=this.canvas.getBoundingClientRect(),holder=root.parentElement!.getBoundingClientRect();
   root.style.left=Math.round(box.left-holder.left+x)+'px';
   root.style.top=Math.round(box.top-holder.top+y)+'px';
   this.placement=key;
  }
  root.hidden=false;
 }
 dispose(){this.root?.remove();this.root=this.button=this.card=null;}
}
