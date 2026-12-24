import { beforeEach, describe, expect, it } from 'vitest';
import { planDiscard, type PlannedDiscard } from './plan-discard.js';

const ALEX = '00000000-0000-4000-8000-00000000000a';
const SAM = '00000000-0000-4000-8000-00000000000b';
const NOW = new Date('2026-06-01T12:00:00Z');

function shiftOn(day: string, staffMemberId: string) {
  return {
    staffMemberId,
    startsAt: new Date(`${day}T09:00:00Z`),
    endsAt: new Date(`${day}T17:00:00Z`),
    untilClose: false,
  };
}

describe('planDiscard', () => {
  let planned: PlannedDiscard[];

  describe('when a change that stays put is in the way of another, which is then in the way of a third', () => {
    beforeEach(() => {
      planned = planDiscard({
        unsent: [
          { shiftId: 'deleted', current: null, lastSent: shiftOn('2026-06-16', ALEX) },
          { shiftId: 'moved-later', current: shiftOn('2026-06-16', SAM), lastSent: shiftOn('2026-06-15', SAM) },
          { shiftId: 'added', current: shiftOn('2026-06-18', SAM), lastSent: null },
          { shiftId: 'waiting', current: shiftOn('2026-06-17', ALEX), lastSent: shiftOn('2026-06-16', SAM) },
        ],
        untouched: [shiftOn('2026-06-15', SAM)],
        archivedStaffMemberIds: new Set(),
        now: NOW,
      });
    });

    it('keeps each one that would clash, and puts back the rest', () => {
      expect(planned.map(({ shiftId, keptReason }) => [shiftId, keptReason])).toEqual([
        ['deleted', null],
        ['moved-later', 'shift_clash'],
        ['added', null],
        ['waiting', 'shift_clash'],
      ]);
    });
  });

  describe('when two Shifts were swapped between two people', () => {
    beforeEach(() => {
      planned = planDiscard({
        unsent: [
          { shiftId: 'first', current: shiftOn('2026-06-15', SAM), lastSent: shiftOn('2026-06-15', ALEX) },
          { shiftId: 'second', current: shiftOn('2026-06-15', ALEX), lastSent: shiftOn('2026-06-15', SAM) },
        ],
        untouched: [],
        archivedStaffMemberIds: new Set(),
        now: NOW,
      });
    });

    it('puts both back', () => {
      expect(planned.map(({ keptReason }) => keptReason)).toEqual([null, null]);
    });
  });
});
