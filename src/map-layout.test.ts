import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import {
  OFFICE_MONITOR_SEAT_SCALE,
  officeSeatTag,
  SEATED_SEAT_OFFSETS,
  deskPosition,
  getThemeConfig,
  resolveSeatedSeatOffset,
} from '../shared/assets-catalog.ts';
import { officeWalkRoute, officeInteractionRoute } from '../shared/map-navigation.ts';
import { VALID_THEME_IDS } from './types.ts';

const SEAT_SIZE = 96;
const LANDMARK_CLEARANCE = 40;
const HALF_SEAT = SEAT_SIZE / 2;
const OVERFLOW_SEAT_COUNT = 6;
const REGULAR_SEAT_COUNT = 14;

function seatFootprint(themeId: (typeof VALID_THEME_IDS)[number], slot: number): [number, number] {
  const theme = getThemeConfig(themeId);
  const [x, y] = deskPosition(theme, slot);
  const [dx, dy] = resolveSeatedSeatOffset(themeId, slot);
  // The renderer adds workerOffset only for helpers, never for the parent bot.
  return [x + dx, y + dy];
}

describe('map redesign layout contract (art spec companion)', () => {
  test('design spec records the footprint, layer contract and four functional zones', () => {
    const spec = fs.readFileSync(path.join(import.meta.dirname, '..', 'docs/map-redesign-spec.md'), 'utf8');
    assert.ok(spec.includes('1376 × 768'));
    assert.ok(spec.includes('sit.png'));
    for (const name of ['员工工作区', '老板区', '活动区', '生活区']) assert.ok(spec.includes(name));
    assert.ok(spec.includes('96×96'));
    assert.ok(spec.includes('L0') && spec.includes('L3'));
  });

  test('every theme exposes 14 regular seats + 6 overflow seats with a distinct seated offset table', () => {
    for (const themeId of VALID_THEME_IDS) {
      const theme = getThemeConfig(themeId);
      assert.equal(theme.botDesks.length, REGULAR_SEAT_COUNT, `${themeId} regular seat count`);
      assert.equal(SEATED_SEAT_OFFSETS[themeId].length, REGULAR_SEAT_COUNT, `${themeId} seated offset table length`);
      assert.ok(theme.overflowGrid.stepX >= 124, `${themeId} overflow stepX`);
      assert.ok(theme.overflowGrid.stepY >= 74, `${themeId} overflow stepY`);
      const [w, h] = theme.designSize;
      assert.equal(w, 1376);
      assert.equal(h, 768);
    }
  });

  test('all 20 seated sprites, including overflow, have disjoint padded boxes in the studio', () => {
    // Existing background themes may improve, but must not acquire new collisions.
    const known: Record<string, string[]> = {
      startup_office: [],
      corporate_office: ['1/12', '12/13', '14/17', '15/18', '16/19'],
      cozy_cafe: ['1/11', '9/17', '9/19', '15/17', '16/18'],
      cyber_ops: ['1/4', '3/12', '5/11', '6/11', '10/13', '10/19', '11/18', '14/17', '16/18', '17/19'],
    };
    for (const themeId of VALID_THEME_IDS) {
      const seatSize = themeId === 'startup_office' ? 90 * OFFICE_MONITOR_SEAT_SCALE + 6 : SEAT_SIZE;
      const seats = Array.from({ length: REGULAR_SEAT_COUNT + OVERFLOW_SEAT_COUNT }, (_, i) => seatFootprint(themeId, i));
      for (const [i, [x, y]] of seats.entries()) {
        for (let j = i + 1; j < seats.length; j++) {
          const [otherX, otherY] = seats[j];
          if (Math.abs(x - otherX) < seatSize && Math.abs(y - otherY) < seatSize) {
            assert.ok(known[themeId].includes(`${i}/${j}`), `${themeId} seats ${i} and ${j} overlap`);
          }
        }
      }
    }
  });

  test('startup map matches its asset manifest and keeps 40px between seats and landmarks', () => {
    const id = 'startup_office';
    const theme = getThemeConfig(id);
    const manifest = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'assets/themes/startup_office/theme.json'), 'utf8'));
    assert.deepEqual(manifest.design_size, theme.designSize);
    assert.deepEqual(manifest.bot_desks, theme.botDesks.map(({ slot, x, y, facing, workerOffset }) =>
      ({ slot, x, y, facing, worker_offset: workerOffset })));
    const { originX, originY, stepX, stepY, cols } = theme.overflowGrid;
    assert.deepEqual(manifest.overflow_grid, { origin_x: originX, origin_y: originY, step_x: stepX, step_y: stepY, cols });
    assert.deepEqual(manifest.designed_overflow, theme.designedOverflow);
    const nav = theme.officeNavigation!;
    assert.deepEqual(manifest.office_navigation, {
      spine_x: nav.spineX, upper_lane_y: nav.upperLaneY, work_lanes: nav.workLanes,
      activity: nav.activity, living: nav.living,
      storage_divider: { inner_spine_x: nav.storageDivider!.innerSpineX, lower_lane_y: nav.storageDivider!.lowerLaneY },
    });
    const interactions = theme.officeInteractions!;
    assert.deepEqual(manifest.office_interactions, {
      screens: interactions.screens,
      boss_screen: interactions.bossScreen,
      keepsake_points: interactions.keepsakePoints,
      spots: Object.fromEntries(Object.entries(interactions.spots).map(([key, { foot, prop, detail, laneY, hostFoot }]) =>
        [key, { foot, prop, detail, ...(laneY === undefined ? {} : { lane_y: laneY }), ...(hostFoot ? {host_foot:hostFoot} : {}) }])),
    });
    const landmarks = [theme.bossDesk, theme.officeDoor, theme.automationBoard];
    assert.deepEqual(
      landmarks.map(({ x, y }) => [x, y]),
      [manifest.boss_desk, manifest.office_door, manifest.automation_board].map(({ x, y }) => [x, y])
    );
    for (let slot = 0; slot < REGULAR_SEAT_COUNT + OVERFLOW_SEAT_COUNT; slot++) {
      const [x, y] = seatFootprint(id, slot);
      // 90x90 sprite anchored at (0.5, 0.9), padded by 3px on each edge.
      const left = x - HALF_SEAT, right = x + HALF_SEAT, top = y - 84, bottom = y + 12;
      assert.ok(left >= 0 && right <= theme.designSize[0] && top >= 0 && bottom <= theme.designSize[1]);
      for (const lm of landmarks) {
        const gapX = Math.max(left - lm.x, lm.x - right, 0);
        const gapY = Math.max(top - lm.y, lm.y - bottom, 0);
        assert.ok(Math.hypot(gapX, gapY) >= LANDMARK_CLEARANCE, `seat ${slot} too close to ${lm.label}`);
      }
    }
  });
});

test('startup office exposes two kinds of break destinations and a connected entrance aisle', () => {
  const theme = getThemeConfig('startup_office');
  const nav = theme.officeNavigation;
  assert.ok(nav, 'the studio needs a layout-specific navigation spec');
  assert.deepEqual(nav.workLanes, [321, 404, 491, 579, 667]);
  assert.ok(nav.activity.length >= 3 && nav.living.length >= 3);
  for (const [x, y] of [...nav.activity, ...nav.living]) {
    assert.ok(x > nav.spineX && x < theme.designSize[0] - 36);
    assert.ok(y > 92 && y < theme.designSize[1] - 25);
  }
  for (const id of VALID_THEME_IDS.filter((id) => id !== 'startup_office')) {
    assert.equal(getThemeConfig(id).officeNavigation, undefined);
    assert.equal(getThemeConfig(id).officeInteractions, undefined);
  }
});

test('entrance routes reach all studio desks and break spots without crossing a desk footprint', () => {
  const theme = getThemeConfig('startup_office');
  const nav = theme.officeNavigation!;
  const door = [theme.officeDoor.x, theme.officeDoor.y] as const;
  const work = [...theme.botDesks.map(({x, y}) => [x, y] as const), ...theme.designedOverflow!];
  // Floor footprints measured from the actual continuous tables, counter and seats in the image.
  const desks = [
    [76, 236, 601, 294], [71, 323, 609, 379], [72, 415, 608, 465],
    [72, 503, 611, 554], [72, 591, 615, 645],
  ];
  const interactions = theme.officeInteractions!;
  assert.equal(work.length, 20);
  assert.equal(interactions.screens.length, 20);
  assert.equal(interactions.keepsakePoints?.length, 20);
  const allScreens = [...interactions.screens, interactions.bossScreen];
  for (const [index, [left, top, w, h]] of allScreens.entries()) {
    assert.ok(w >= 28 && h >= 14 && left > 0 && top > 0 &&
      left + w < theme.designSize[0] && top + h < theme.designSize[1], `invalid monitor rect ${index}`);
    for (const [x2, y2, w2, h2] of allScreens.slice(index + 1)) {
      assert.ok(left + w <= x2 || x2 + w2 <= left || top + h <= y2 || y2 + h2 <= top);
    }
  }
  for (const [index, [x, y]] of work.entries()) {
    const [left, , right, bottom] = desks[Math.floor(index / 4)];
    const [mx, my, mw, mh] = interactions.screens[index];
    assert.ok(x > left && x < right && y - bottom >= 6 && y - bottom <= 24,
      `seat ${index} should be directly in front of its continuous table`);
    assert.ok(Math.abs(x - mx - mw / 2) <= 3.5, `seat ${index} is centered on its monitor`);
    assert.ok(y - 90 * OFFICE_MONITOR_SEAT_SCALE * .9 > my + mh + 3,
      `rear sprite of seat ${index} should not cover the display`);
    const [px,py]=interactions.keepsakePoints![index];
    assert.ok(px - 11 > mx + mw && py > my + mh && px < right - 14, `keepsake ${index} has clear tabletop`);
    if (index%4<3) {
      const [nx]=interactions.screens[index+1];
      assert.ok(px+13 < nx, `keepsake ${index} cannot cross into the next display`);
      assert.ok(work[index+1][0]-x <= 150, 'paired stations stay close while their shared plant breaks up the row');
    }
  }
  const furniture = [
    ...desks,
    [659, 256, 832, 384], [664, 507, 842, 635], // two intact freestanding cabinets
    [610, 112, 783, 173], // owner desk
    [929, 373, 1295, 471], // cafe counter
    [949, 476, 1007, 546], [1221, 476, 1283, 546], // cafe tables
    [1047, 635, 1183, 708], // lounge couch
    [933, 151, 980, 194], // planter in the window alcove
  ];
  const destinations = [...work, ...nav.activity, ...nav.living, [theme.bossDesk.x, theme.bossDesk.y] as const];
  for (const dest of destinations) {
    const spot = Object.values(interactions.spots).find(({foot: [x,y]}) => x === dest[0] && y === dest[1]);
    const route = spot ? officeInteractionRoute(nav, door, spot) : officeWalkRoute(nav, door, dest);
    assert.deepEqual(route[0], [...door]);
    assert.deepEqual(route.at(-1), [...dest]);
    assert.ok(route.some(([x]) => x === nav.spineX), `no central aisle for ${dest}`);
    for (let i = 1; i < route.length; i++) {
      const [ax, ay] = route[i - 1], [bx, by] = route[i];
      assert.ok(ax === bx || ay === by, 'only use horizontal and vertical corridor segments');
      for (const [left, top, right, bottom] of furniture) {
        const crosses = ax === bx
          ? ax >= left && ax <= right && Math.max(ay, by) >= top && Math.min(ay, by) <= bottom
          : ay >= top && ay <= bottom && Math.max(ax, bx) >= left && Math.min(ax, bx) <= right;
        assert.ok(!crosses, `route to ${dest} crosses painted furniture at ${left},${top}`);
      }
    }
  }
});

test('B petal islands keep a close paired pitch and fit tags between display surfaces', () => {
  const theme=getThemeConfig('startup_office');
  const interaction=theme.officeInteractions!;
  const seat=(n:number)=>deskPosition(theme,n);
  const horizontal = [0,4,8,12,16].reduce((sum,i)=>sum+seat(i+3)[0]-seat(i)[0],0)/15;
  const vertical=(seat(16)[1]-seat(0)[1])/4;
  assert.ok(horizontal>=114&&horizontal<=119, 'five compact paired rows with wider middle pot gaps');
  assert.ok(vertical>=84&&vertical<=87, 'comparable row density');
  for (let row=0;row<5;row++) {
    const base=row*4;
    assert.ok(seat(base+1)[0]-seat(base)[0]<=110);
    assert.ok(seat(base+3)[0]-seat(base+2)[0]<=110);
  }
  for(const [i, monitor] of interaction.screens.entries()){
    const tag=officeSeatTag(interaction.screens,i)!;
    assert.ok(tag.width>=42);
    const own=[monitor,interaction.screens[i+4]].filter(Boolean);
    assert.ok(own.every(([x,,w])=>tag.x-tag.width*.5>=x+w+2),`tag ${i} should not cover its own or the screen below`);
    if(i%4<3){
      const next=[interaction.screens[i+1],interaction.screens[i+5]].filter(Boolean);
      assert.ok(next.every(([x])=>tag.x+tag.width*.5<=x-2),`tag ${i} should stay short of the neighboring screen`);
    }
  }
});

function jpegDimensions(buffer: Buffer): [number, number] {
  assert.equal(buffer.readUInt16BE(0), 0xffd8);
  for (let offset = 2; offset + 9 < buffer.length;) {
    assert.equal(buffer[offset], 0xff, 'JPEG marker');
    const marker = buffer[offset + 1];
    const size = buffer.readUInt16BE(offset + 2);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      return [buffer.readUInt16BE(offset + 7), buffer.readUInt16BE(offset + 5)];
    }
    assert.ok(size >= 2, 'JPEG segment length');
    offset += size + 2;
  }
  throw new Error('Missing JPEG frame header');
}

test('all four delivered JPG backgrounds match their live 1376 × 768 coordinate space', () => {
  for (const id of VALID_THEME_IDS) {
    const file = path.join(import.meta.dirname, '..', 'assets', 'themes', id, 'bg.jpg');
    assert.deepEqual(jpegDimensions(fs.readFileSync(file)), getThemeConfig(id).designSize, id);
  }
});
