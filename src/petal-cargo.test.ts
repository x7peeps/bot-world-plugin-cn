import {assert,describe,test} from 'orca/testing';
import {cargoPosition,cargoText,paintPetalCargo,petalCargoKind,type PetalCargo} from '../shared/petal-cargo.ts';
import {PETAL_FACILITIES} from '../shared/petal-recreation.ts';

describe('Carrying desk items',()=>{
  test('uses actual keepsakes before generic props, with stable fallback',()=>{
    assert.equal(petalCargoKind('bot-1','keyboard'),'keyboard');
    assert.equal(petalCargoKind('bot-2','sprout'),'sprout');
    assert.equal(petalCargoKind('bot-1'),petalCargoKind('bot-1'));
    assert.equal(cargoPosition(0).grip,1);
    assert.equal(cargoPosition(1).grip,0);
    assert.ok(cargoPosition(.5).x>0 && cargoPosition(.5).x<cargoPosition(1).x);
    assert.ok(cargoPosition(0).y<cargoPosition(1).y);
  });
  test('activity bubbles wait until the prop is down and never echo an id or task',()=>{
    const labels:string[]=[];
    let saves=0;
    const c={save(){saves++},restore(){saves--},translate(){},beginPath(){},ellipse(){},fill(){},fillRect(){},
      measureText(){return {width:48}},fillText(s:string){labels.push(s)},globalAlpha:1} as unknown as CanvasRenderingContext2D;
    for(const facility of PETAL_FACILITIES) {
      const cargo:PetalCargo={kind:'gamepad',placed:.5,mood:'happy',time:0,facility};
      const start=labels.length;
      paintPetalCargo(c,cargo,false,'zh-CN');
      assert.equal(labels.length,start);
      paintPetalCargo(c,{...cargo,placed:1},true,'zh-CN');
      assert.equal(labels.length,start+1);
      assert.equal(labels.at(-1),cargoText(cargo,'zh-CN'));
      assert.notEqual(labels.at(-1),cargoText(cargo,'en'));
      assert.equal(saves,0);
    }
    assert.equal(new Set(labels).size,PETAL_FACILITIES.length);
    paintPetalCargo(c,{kind:'folder',mood:'lift',time:0,placed:0},false,'zh-CN');
    assert.equal(labels.at(-1),'出发啦！');
  });
});
