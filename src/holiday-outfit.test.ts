import {assert,test} from 'orca/testing';
import {paintBotOutfit,paintOwnerOutfit} from '../shared/holiday-outfit.ts';
import {HOLIDAY_ART} from '../shared/holiday-art.ts';
import {VALID_CHARACTER_IDS} from './types.ts';

function recorder(){
  const boxes:{x:number;y:number;w:number;h:number;ink:string}[]=[];
  const canvas={
    depth:0, fillStyle:'',
    save(){this.depth++;},
    restore(){this.depth--;},
    translate(){},scale(){},
    fillRect(x:number,y:number,w:number,h:number){boxes.push({x,y,w,h,ink:this.fillStyle});},
  };
  return {boxes,canvas,ctx:canvas as unknown as CanvasRenderingContext2D};
}

test('every native seated, standing and walking sprite keeps holiday headwear inside its original canvas',()=>{
  const {boxes,canvas,ctx}=recorder();
  for(const theme of Object.values(HOLIDAY_ART)){
    for(const id of VALID_CHARACTER_IDS){
      for(const pose of ['sit.png','sit-back.png','idle.png','idle.png#Down0','idle.png#Up1']){
        boxes.length=0;
        paintBotOutfit(ctx,theme,'../assets/characters/'+id+'/'+pose,0,0,144);
        assert.equal(canvas.depth,0);
        assert.ok(boxes.length>12 && boxes.length<90);
        // Paint operations are in the sprite's local 144-unit coordinates.
        for(const b of boxes){
          assert.ok(b.x>=0 && b.x+b.w<=144 && b.y>=0 && b.y+b.h<115 && b.ink);
        }
      }
    }
  }
});

test('owner wear clears the eye row and hands, custom portraits get only a corner accessory',()=>{
  const {boxes,canvas,ctx}=recorder();
  for(const theme of Object.values(HOLIDAY_ART)){
    for(const seat of [false,true]){
      boxes.length=0;
      paintOwnerOutfit(ctx,theme,0,0,1,seat);
      const eye=seat?-25:-44;
      assert.ok(boxes.some(b=>b.y<eye) && boxes.some(b=>b.y>eye));
      for(const b of boxes){
        assert.ok(b.y+b.h<eye || b.y>eye+6);
        assert.ok(b.y+b.h<=(seat?-4:-21));
      }
      assert.equal(canvas.depth,0);
    }
    boxes.length=0;
    paintBotOutfit(ctx,theme,'custom',0,0,100);
    assert.ok(boxes.length>0 && boxes.every(b=>b.x>65 && b.y+b.h<17));
    boxes.length=0;
    paintBotOutfit(ctx,theme,'/ddochi/idle.png',0,0,10);
    assert.equal(boxes.length,0);
  }
});

test('night lighting uses a single cached patch per pose and respects costume changes',()=>{
  const {ctx}=recorder();
  let layers=0, blits=0;
  Object.assign(ctx,{
    canvas:{ownerDocument:{createElement(){
      layers++;
      return {getContext:()=>recorder().ctx};
    }}},
    drawImage(){blits++;},
    fillRect(){throw Error('Per-pixel filter work on the main canvas');},
  });
  const walk='/ddochi/idle.png#Up';
  for(let i=0;i<100;i++)paintBotOutfit(ctx,HOLIDAY_ART.christmas,walk+i%2,10,20,72);
  assert.equal(layers,1);
  assert.equal(blits,100);
  paintBotOutfit(ctx,HOLIDAY_ART.christmas,walk+'1',10,20,72,'#ffffff');
  paintBotOutfit(ctx,HOLIDAY_ART.newYear,walk+'0',10,20,72);
  assert.equal(layers,3);
});
