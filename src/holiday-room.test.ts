import {assert,test} from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {HOLIDAY_ART} from '../shared/holiday-art.ts';
import {paintHolidayRoom} from '../shared/holiday-room.ts';
import {VALID_THEME_IDS} from './types.ts';

const viewport={originX:0,originY:0,scale:1,designW:1376,designH:768};
type Rect = [number,number,number,number];
function recorder(){
  const pixels:Rect[]=[];
  let saves=0;
  const ctx={
    fillStyle:'',globalAlpha:1,
    fillRect(...rect:Rect){pixels.push(rect);},
    save(){saves++;},restore(){saves--;},scale(){},translate(){},
  };
  return {pixels,ctx:ctx as unknown as CanvasRenderingContext2D,depth:()=>saves};
}
test('holiday rooms on four maps keep decorations in bounds and clear of petal screens and keepsakes',()=>{
  const props=getThemeConfig('startup_office').officeInteractions!;
  const protectedAreas=[
    ...props.screens,props.bossScreen,
    ...props.keepsakePoints!.map(([x,y])=>[x-8,y-8,16,16]),
  ];
  for(const id of VALID_THEME_IDS)for(const theme of Object.values(HOLIDAY_ART)){
    const {ctx,pixels,depth}=recorder();
    paintHolidayRoom(ctx,viewport,id,theme,0);
    assert.equal(depth(),0);
    assert.ok(pixels.length>100,id+' '+theme.id);
    for(const [x,y,w,h] of pixels){
      assert.ok(x>=0&&x+w<=1376&&y>=0&&y+h<=768);
      if(id==='startup_office'){
        assert.ok(!protectedAreas.some(([u,v,a,b])=>x<u+a&&x+w>u&&y<v+b&&y+h>v));
      }
    }
  }
});

test('one cached room per viewport, no glints on a stopped clock and bounded animation work',()=>{
  const {ctx,pixels,depth}=recorder();
  let surfaces=0,blits=0;
  Object.assign(ctx,{
    canvas:{ownerDocument:{createElement(){
      surfaces++;
      return {getContext:()=>recorder().ctx};
    }}},
    drawImage(){blits++;},
  });
  paintHolidayRoom(ctx,viewport,'startup_office',HOLIDAY_ART.christmas,0);
  paintHolidayRoom(ctx,{...viewport,originY:-50,scale:2},'startup_office',HOLIDAY_ART.christmas,0);
  assert.equal(surfaces,1);
  assert.equal(pixels.length,0);
  for(let tick=1;tick<=16;tick++){
    pixels.length=0;
    paintHolidayRoom(ctx,viewport,'startup_office',HOLIDAY_ART.christmas,tick/4);
    assert.ok(pixels.length>0&&pixels.length<=64);
  }
  assert.equal(surfaces,1);
  assert.equal(blits,18);
  paintHolidayRoom(ctx,viewport,'startup_office',HOLIDAY_ART.newYear,0);
  paintHolidayRoom(ctx,viewport,'cozy_cafe',HOLIDAY_ART.newYear,0);
  assert.equal(surfaces,3);
  assert.equal(depth(),0);
});
