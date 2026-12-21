import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import {
  SEATED_SEAT_OFFSETS,
  SEATED_SEAT_OVERFLOW_OFFSET,
  deskPosition,
  getThemeConfig,
  resolveSeatedSeatOffset,
} from '../shared/assets-catalog.ts';
import { VALID_THEME_IDS } from './types.ts';

const MIN_SEAT_CENTRE_DISTANCE = 96;
const LANDMARK_CLEARANCE = 40;
const SEAT_FOOTPRINT_RADIUS = 48;
const OVERFLOW_SEAT_COUNT = 6;
const REGULAR_SEAT_COUNT = 14;

function seatFootprint(themeId: (typeof VALID_THEME_IDS)[number], slot: number): [number, number] {
  const theme = getThemeConfig(themeId);
  if (slot < theme.botDesks.length) {
    const desk = theme.botDesks[slot];
    const seatedOffset = resolveSeatedSeatOffset(themeId, slot);
    return [
      desk.x + desk.workerOffset[0] + seatedOffset[0],
      desk.y + desk.workerOffset[1] + seatedOffset[1],
    ];
  }
  const [x, y] = deskPosition(theme, slot);
  return [x + SEATED_SEAT_OVERFLOW_OFFSET[0], y + SEATED_SEAT_OVERFLOW_OFFSET[1]];
}

function distance(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

describe('map redesign layout contract (art spec companion)', () => {
  test('design spec exists and lists the exact art problem, layering, and GPT/dots prompts', () => {
    const spec = fs.readFileSync(path.join(import.meta.dirname, '..', 'docs/map-redesign-spec.md'), 'utf8');
    assert.ok(spec.includes('1376 × 768'));
    assert.ok(spec.includes('sit.png'));
    assert.ok(spec.includes('Remove every office chair, stool, beanbag, and seat'));
    assert.ok(spec.includes('GPT / dots'));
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

  test('diagnostic baseline reproduces the current sprite-chair overlaps in all four themes', () => {
    // This test documents the bug at baseline 7e85617; after the redesigned maps land,
    // the seat anchors must be re-laid out so this overlap list becomes empty and the
    // assertion is flipped to zero. Kept as an explicit regression marker for the art work.
    const overlaps: Record<string, Array<[number, number]>> = {
      startup_office: [[0, 11], [4, 13]],
      corporate_office: [[1, 12], [2, 4]],
      cozy_cafe: [[1, 11], [8, 13]],
      cyber_ops: [[1, 4], [3, 12], [5, 11]],
    };
    for (const themeId of VALID_THEME_IDS) {
      const seats = Array.from({ length: REGULAR_SEAT_COUNT }, (_, slot) => seatFootprint(themeId, slot));
      const found: Array<[number, number]> = [];
      for (let i = 0; i < seats.length; i++) {
        for (let j = i + 1; j < seats.length; j++) {
          if (distance(seats[i], seats[j]) < MIN_SEAT_CENTRE_DISTANCE) found.push([i, j]);
        }
      }
      assert.deepEqual(found, overlaps[themeId], `${themeId} baseline overlaps changed; update spec anchors if intended`);
    }
  });

  test('overflow seats 14..19 stay on canvas; baseline landmark conflicts are documented for the redesign', () => {
    const baselineLandmarkConflicts: Record<string, string[]> = {
      startup_office: ['14-boss', '17-boss'],
      corporate_office: [],
      cozy_cafe: [],
      cyber_ops: [],
    };
    const baselineOverflowRegularConflicts: Record<string, string[]> = {
      startup_office: [],
      corporate_office: [],
      cozy_cafe: ['17-9'],
      cyber_ops: ['18-11'],
    };
    for (const themeId of VALID_THEME_IDS) {
      const theme = getThemeConfig(themeId);
      const regular = Array.from({ length: REGULAR_SEAT_COUNT }, (_, slot) => seatFootprint(themeId, slot));
      const landmarks = [theme.bossDesk, theme.officeDoor, theme.automationBoard];
      const conflicts: string[] = [];
      const regularConflicts: string[] = [];
      for (let slot = REGULAR_SEAT_COUNT; slot < REGULAR_SEAT_COUNT + OVERFLOW_SEAT_COUNT; slot++) {
        const seat = seatFootprint(themeId, slot);
        assert.ok(seat[0] >= SEAT_FOOTPRINT_RADIUS && seat[0] <= theme.designSize[0] - SEAT_FOOTPRINT_RADIUS, `${themeId} overflow ${slot} x in bounds`);
        assert.ok(seat[1] >= SEAT_FOOTPRINT_RADIUS && seat[1] <= theme.designSize[1] - SEAT_FOOTPRINT_RADIUS, `${themeId} overflow ${slot} y in bounds`);
        for (const [idx, other] of regular.entries()) {
          if (distance(seat, other) < MIN_SEAT_CENTRE_DISTANCE) {
            regularConflicts.push(`${slot}-${idx}`);
          }
        }
        for (const [idx, lm] of landmarks.entries()) {
          if (distance(seat, [lm.x, lm.y]) < MIN_SEAT_CENTRE_DISTANCE + LANDMARK_CLEARANCE) {
            conflicts.push(`${slot}-${['boss', 'door', 'board'][idx]}`);
          }
        }
      }
      assert.deepEqual(conflicts, baselineLandmarkConflicts[themeId], `${themeId} baseline landmark conflicts changed; new map must clear all`);
      assert.deepEqual(
        regularConflicts,
        baselineOverflowRegularConflicts[themeId],
        `${themeId} baseline overflow/regular conflicts changed; new map must clear all`
      );
    }
  });
});
