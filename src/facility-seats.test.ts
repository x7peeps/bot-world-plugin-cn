import { assert, test } from 'orca/testing';
import { deskPosition, getThemeConfig, type OfficePoint } from '../shared/assets-catalog.ts';
import { facilitySeats } from '../shared/facility-seats.ts';
import { petalFloorSegmentClear, petalWalkRoute } from '../shared/map-navigation.ts';
import { PETAL_FACILITIES } from '../shared/petal-recreation.ts';

const theme = getThemeConfig('startup_office');
const decor = theme.officeInteractions!;

test('shared stations have 19 distinct, walkable foot anchors with space for neighbouring bodies', () => {
  const capacity = { tea:3, books:3, sofa:3, arcade:2, dumbbell:2, cycle:2, stretch:2, yoga:2 };
  const points: OfficePoint[] = [];
  for (const kind of PETAL_FACILITIES) {
    const seats = facilitySeats(kind, decor);
    assert.equal(seats.length, capacity[kind]);
    assert.deepEqual(seats[0], decor.spots[kind].foot);
    for (const p of seats) {
      const [x, y] = p;
      // Include the base of the sprite, not just the centre pixel.
      assert.ok(petalFloorSegmentClear([x-14,y], [x+14,y]), kind);
      assert.ok(petalFloorSegmentClear([x,y-6], [x,y+6]), kind);
      assert.ok(points.every(([u,v]) => Math.hypot(x-u,y-v) >= 40), kind);
      points.push(p);
    }
  }
  assert.equal(points.length, 19);
  assert.deepEqual(facilitySeats('arcade', decor)[1], decor.spots.arcade.hostFoot);
});

test('all twenty desks can reach every shared station seat and return without crossing furniture or walls', () => {
  assert.equal(decor.screens.length, 20);
  for (const kind of PETAL_FACILITIES) {
    for (const seat of facilitySeats(kind, decor)) {
      for (let i = 0; i < decor.screens.length; ++i) {
        const [x,y] = deskPosition(theme, i);
        const desk: OfficePoint = [x,y];
        for (const [from,to] of [[desk,seat],[seat,desk]]) {
          const route = petalWalkRoute(from,to);
          assert.ok(route?.length, JSON.stringify({kind,from,to}));
          assert.deepEqual(route![0], from);
          assert.deepEqual(route!.at(-1), to);
          assert.ok(route!.every((p,n) => !n || petalFloorSegmentClear(route![n-1], p)));
        }
      }
    }
  }
});

test('the north approach keeps the walking sprite clear of the painted coffee counter edge',()=>{
  const route=petalWalkRoute([173,313],decor.spots.tea.foot)!;
  for (let i=1; i<route.length; i++) {
    const [x,y]=route[i], [u,v]=route[i-1];
    if (u===x && Math.max(v,y)>413 && Math.min(v,y)<470) assert.ok(x+16<926);
  }
});

test('two fitness riders have separate walkable slots and physical bike rigs with independent phases',async()=>{
  const {fitnessPose,fitnessPhase}=await import('../shared/fitness-motion.ts');
  const {fitnessEquipment}=await import('../shared/facility-seats.ts');
  const seats=facilitySeats('cycle',decor);
  assert.equal(seats.length,2);
  const spacing=Math.hypot(seats[0][0]-seats[1][0],seats[0][1]-seats[1][1]);
  assert.ok(spacing>=52);
  const first=fitnessEquipment('cycle',decor,0)!;
  const second=fitnessEquipment('cycle',decor,1)!;
  assert.notDeepEqual(first,second);
  const a={kind:'cycle',position:seats[0],slot:0,phase:'action',time:3,progress:.2,heading:'Left',botId:'a'} as const;
  const b={...a,position:seats[1],slot:1,botId:'b'} as const;
  assert.notEqual(fitnessPhase('cycle',a.time,a.slot,false),fitnessPhase('cycle',b.time,b.slot,false));
  assert.equal(fitnessPhase('cycle',a.time,b.slot,true),0);
  const [ap,bp]=[fitnessPose(a,decor,false),fitnessPose(b,decor,false)];
  assert.equal(ap?.hip[0],first[0]-10);
  assert.equal(bp?.hip[0],second[0]-10);
  assert.ok(ap && bp && ap.arms[0][2][0]!==bp.arms[0][2][0]);
});
