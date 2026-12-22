import { assert, describe, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { clipPetalFurniture } from '../shared/petal-depth.ts';
import { resolveActorOutline } from '../shared/actor-outline.ts';

function hidden(x:number,y:number,footX:number,footY:number):boolean {
  const view={originX:-113,originY:46,scale:1.75,designW:1376,designH:768};
  let parity=false,visible=true;
  const px=x*view.scale+view.originX,py=y*view.scale+view.originY;
  const ctx={
    beginPath(){parity=false;},
    rect(l:number,t:number,w:number,h:number){
      if(px>=l && px<l+w && py>=t && py<t+h) parity=!parity;
    },
    clip(rule:string){assert.equal(rule,'evenodd');visible=visible && parity;},
  } as unknown as CanvasRenderingContext2D;
  clipPetalFurniture(ctx,view,footX,footY,2600,1600);
  return !visible;
}

describe('Petal desk depth',()=>{
  test('all physical screens mask passing actors but preserve seated workers and the aisle',()=>{
    const screens=getThemeConfig('startup_office').officeInteractions!.screens;
    for (const [x,y,w,h] of screens){
      const cx=x+w/2;
      assert.ok(hidden(cx,y+2,cx,y+4));
      assert.ok(hidden(cx,y+h-1,cx,y+4));
      if(y>300) assert.ok(!hidden(cx,y-6,cx,y+4));
      assert.ok(!hidden(cx,y+2,cx,y+81));
    }
    assert.ok(hidden(215,331,215,322));
    assert.ok(!hidden(215,331,215,399));
    assert.ok(hidden(700,260,700,249));
    assert.ok(!hidden(632,260,632,249));
  });
  test('working and error body outlines differ from attention, idle stays quiet',()=>{
    assert.equal(resolveActorOutline({working:true})?.role,'working');
    assert.equal(resolveActorOutline({error:true})?.role,'error');
    assert.notEqual(resolveActorOutline({error:true})?.color,resolveActorOutline({needsOwner:true})?.color);
    assert.equal(resolveActorOutline({working:false,error:false}),null);
  });
});
