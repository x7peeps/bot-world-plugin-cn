import type { CharacterId } from '../src/types.ts';

export type WalkFacing = 'Left' | 'Right' | 'Up' | 'Down';

// Choose the current leg, not the eventual destination or the desk's orientation.
export function walkFacing(dx:number,dy:number):WalkFacing {
  if (Math.abs(dy)>Math.abs(dx)) return dy<0?'Up':'Down';
  return dx<0?'Left':'Right';
}

// Native orientation of each idle.png. The seated sprites have their own convention.
const looksRight:Readonly<Record<CharacterId,boolean>>={
  bot_world:false, cloud_ops:false, cost:false, cve:true, ddochi:false,
  doc_review:false, iac:false, internal_tools:true, personal_assist:true,
  security:false, worker_helper:false,
};
export function walkFlip(id:CharacterId,face:WalkFacing):'horizontal'|'none' {
  if (face==='Up'||face==='Down') return 'none';
  return (face==='Right')===looksRight[id]?'none':'horizontal';
}

const colors: Record<string,string> = {
  bot_world:'#d6a8de',cloud_ops:'#94cef8',cost:'#55bf64',cve:'#b73c4a',ddochi:'#6ebeb1',
  doc_review:'#91273f',iac:'#9c72af',internal_tools:'#e18e40',personal_assist:'#278381',
  security:'#405580', worker_helper:'#9fafb8',
};

// The original rear artwork includes a chair. Retain its head/upper back only,
// adding short standing feet beneath it. Keep the two stride frames per asset.
export class VerticalWalkFrames {
  private cache = new Map<string,HTMLCanvasElement>();
  frame(path:string,source:HTMLImageElement,step:boolean,north:boolean) {
    const key=path+Number(step)+Number(north);
    const existing=this.cache.get(key);
    if(existing)return existing;
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    if(canvas.dataset)canvas.dataset.walkSource=path;
    const c=canvas.getContext('2d');
    if(!c?.ellipse || !c.drawImage)return;
    const id=path.split('/').at(-2) as CharacterId;
    const robot=id==='worker_helper';
    const coat=colors[id]??'#73c8bd';
    const oval=(x:number,y:number,w:number,h:number,color:string)=>{
      c.beginPath();
      c.ellipse(x,y,w,h,0,0,Math.PI*2);
      c.fillStyle=color;
      c.fill();
      c.lineWidth=3;
      c.strokeStyle='#302133';
      c.stroke();
    };
    // South is a front three-quarter view. Bring the face over the stride
    // centre and alternate the original feet without distorting the head.
    if(!north){
      const offset=robot?0:looksRight[id]?-8:8;
      const split=137;
      const shift=step?3:-3;
      c.drawImage(source,0,0,192,split,offset,4,192,split-4);
      for(const x of [0,96]){
        const stride=x===0?shift:-shift;
        c.drawImage(source,x,split,96,192-split,x+offset,split,96,192-split+stride);
      }
      this.cache.set(key,canvas);
      return canvas;
    }
    oval(96,168,39,6,'#35253430');
    for(const side of [-1,1]){
      const lifted=(side===1)===step;
      if(!robot)oval(96+side*22,lifted?151:158,12,10,coat);
      oval(96+side*(robot?29:37),lifted?114:120,11,18,coat);
    }
    oval(96,robot?105:111,robot?34:41,robot?59:42,coat);
    if(robot){
      c.drawImage(source,0,0,192,53,0,0,192,53);
      oval(96,113,17,8,'#526472');
    }else{
      c.drawImage(source,0,0,192,88,0,0,192,88);
    }
    this.cache.set(key,canvas);
    return canvas;
  }
}
