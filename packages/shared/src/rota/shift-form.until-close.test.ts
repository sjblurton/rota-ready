import { beforeEach, describe, expect, it } from 'vitest';
import { type WeekCloses } from './shift-times.js';
import { shiftFormSchema, shiftRequestSchema } from './shift-form.js';

const LONDON = 'Europe/London';
const STAFF_MEMBER_ID = '6b3f1c2e-8d4a-4f5b-9c7e-1a2b3c4d5e6f';

describe('shiftFormSchema with Until Close', () => {
  const weekCloses: WeekCloses = {
    timeZone: LONDON,
    closeDownMinutes: 60,
    days: [{ date: '2026-07-15', closedDay: null, opensAt: [], closesAt: ['2026-07-15T22:00:00.000Z'] }],
  };
  let result: ReturnType<ReturnType<typeof shiftFormSchema>['safeParse']>;

  describe('when an Until Close Shift starts at 17:00 with no end time chosen', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('sends it as Until Close, leaving the end for the API to work out', () => {
      expect(result.data).toEqual({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
        untilClose: true,
        roleId: null,
        notes: null,
      });
    });
  });

  describe('when an Until Close Shift starts after the last period', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '23:30',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it with the no-close key on Until Close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['untilClose'], message: 'validation.shiftNoClose' }),
      ]);
    });
  });

  describe('when an Until Close Shift would run from 06:00 to midnight', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '06:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it with the too-long key on Until Close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['untilClose'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the Staff Member already has a Shift from 23:30 and adds an Until Close Shift at 17:00', () => {
    beforeEach(() => {
      result = shiftFormSchema(
        () => weekCloses,
        [
          {
            staffMemberId: STAFF_MEMBER_ID,
            startsAt: '2026-07-15T22:30:00.000Z',
            endsAt: '2026-07-16T01:00:00.000Z',
          },
        ],
      ).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
      });
    });

    it('rejects it as overlapping, using the midnight close', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
      ]);
    });
  });

  describe("when the Staff Member already has a Shift from 23:30, and the Until Close Shift's Role decides its Department", () => {
    const BAR_ROLE_ID = '0f9e8d7c-6b5a-4c3d-8e1f-2a3b4c5d6e7f';
    const kitchenClose: WeekCloses = {
      ...weekCloses,
      closeDownMinutes: 30,
      days: [{ date: '2026-07-15', closedDay: null, opensAt: [], closesAt: ['2026-07-15T21:00:00.000Z'] }],
    };
    const lateShift = {
      staffMemberId: STAFF_MEMBER_ID,
      startsAt: '2026-07-15T22:30:00.000Z',
      endsAt: '2026-07-16T01:00:00.000Z',
    };

    function untilCloseShiftWithRole(roleId: string) {
      return shiftFormSchema(
        ({ roleId: chosen }) => (chosen === BAR_ROLE_ID ? weekCloses : kitchenClose),
        [lateShift],
      ).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: true,
        roleId,
      });
    }

    it('accepts it in the Kitchen, which closes before the other Shift starts', () => {
      expect(untilCloseShiftWithRole('').success).toBe(true);
    });

    it("rejects it as overlapping in the Bar, using the Bar's later close", () => {
      expect(untilCloseShiftWithRole(BAR_ROLE_ID).error?.issues).toEqual([
        expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
      ]);
    });
  });

  describe('when the Shift is not Until Close and has no end time', () => {
    beforeEach(() => {
      result = shiftFormSchema(() => weekCloses).safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '17:00',
        endTime: '',
        untilClose: false,
      });
    });

    it('marks the end time as required', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.required' }),
      ]);
    });
  });
});

describe('shiftRequestSchema with Until Close', () => {
  let result: ReturnType<typeof shiftRequestSchema.safeParse>;

  describe('when the request is Until Close with no end', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
        untilClose: true,
      });
    });

    it('accepts it', () => {
      expect(result.data).toMatchObject({ untilClose: true });
    });
  });

  describe('when the request is neither Until Close nor has an end', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId: STAFF_MEMBER_ID,
        startsAt: '2026-07-15T16:00:00.000Z',
      });
    });

    it('rejects it', () => {
      expect(result.success).toBe(false);
    });
  });
});
