import { beforeEach, describe, expect, it } from 'vitest';
import { aimPointer } from './aim.ts';
import { SCREEN_SIZE } from './report.ts';

let moved: string[];

const moves = (what: string) => () => Promise.resolve(void moved.push(what));

describe.each([
  { size: SCREEN_SIZE.phone, only: 'drawn pointer' },
  { size: SCREEN_SIZE.computer, only: 'mouse' },
])('when a recording aims at a point at $size width', ({ size, only }) => {
  beforeEach(async () => {
    moved = [];
    await aimPointer({ size, moveMouse: moves('mouse'), slideDrawing: moves('drawn pointer') });
  });

  it(`moves only the ${only}`, () => {
    expect(moved).toEqual([only]);
  });
});
