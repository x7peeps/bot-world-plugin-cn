import {assert,test} from 'orca/testing';
import {OFFICE_ACTIVITIES} from '../shared/i18n-office-activities.ts';
import {PETAL_FACILITIES,petalFacilityLabel} from '../shared/petal-recreation.ts';
import {cargoText,type PetalCargo} from '../shared/petal-cargo.ts';

test('all eight facilities, carried props and seat-specific reactions change languages in place',()=>{
  const cargo:PetalCargo={kind:'folder',placed:1,time:1,mood:'happy',sharing:true};
  for(const locale of ['zh-CN','en','ko'] as const) {
    const t=OFFICE_ACTIVITIES[locale];
    assert.equal(cargoText({...cargo,mood:'lift'},locale),t.cargo.lift);
    for(const key of PETAL_FACILITIES){
      assert.equal(petalFacilityLabel(key,locale),t.facilities[key]);
      cargo.facility=key;
      cargo.slot=0;
      assert.equal(cargoText(cargo,locale),t.cargo.remarks[key]);
      if(key==='cycle'||key==='stretch'||key==='yoga')continue;
      t.cargo.replies[key].forEach((line,i)=>{
        cargo.slot=i+1;
        assert.equal(cargoText(cargo,locale),line);
      });
    }
  }
});
