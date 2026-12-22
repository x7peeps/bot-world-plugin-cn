import {assert,describe,test} from 'orca/testing';
import {cargoPosition,cargoSpeech,cargoText,paintPetalCargo,petalCargoKind,type PetalCargo} from '../shared/petal-cargo.ts';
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
      const settled={...cargo,placed:1};
      assert.equal(cargoSpeech(cargo,'zh-CN'),'');
      assert.equal(cargoSpeech({...settled,mood:'return'},'zh-CN'),'');
      assert.equal(cargoSpeech({...settled,quiet:true},'zh-CN'),'');
      assert.equal(cargoSpeech({...settled,time:6},'zh-CN'),'');
      assert.equal(cargoSpeech(settled,'zh-CN'),cargoText(cargo,'zh-CN'));
      assert.notEqual(cargoSpeech(settled,'zh-CN'),cargoSpeech(settled,'en'));
      paintPetalCargo(c,cargo,false,'zh-CN');
      paintPetalCargo(c,settled,true,'zh-CN');
      assert.equal(labels.length,0,'the prop must not draw a side caption');
      assert.equal(saves,0);
    }
    assert.equal(cargoSpeech({kind:'folder',mood:'lift',time:0,placed:0},'zh-CN'),'出发啦！');
    for(const facility of ['window','phone'] as const)
      assert.equal(cargoSpeech({kind:'folder',mood:'happy',time:0,placed:1,facility},'zh-CN'),'');
  });
});
