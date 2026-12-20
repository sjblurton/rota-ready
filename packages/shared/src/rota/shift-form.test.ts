import { beforeEach, describe, expect, it } from 'vitest';
import { shiftFormSchema, shiftFormValues, shiftRequestSchema } from './shift-form.js';

const LONDON = 'Europe/London';
const STAFF_MEMBER_ID = '6b3f1c2e-8d4a-4f5b-9c7e-1a2b3c4d5e6f';
const ROLE_ID = '0d9c4b7a-2e1f-4a3b-8c5d-6e7f8a9b0c1d';

describe('shiftRequestSchema', () => {
  const staffMemberId = STAFF_MEMBER_ID;
  let result: ReturnType<typeof shiftRequestSchema.safeParse>;

  describe('when the times come from toISOString and last 8 hours', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: new Date('2026-07-15T08:00:00Z').toISOString(),
        endsAt: new Date('2026-07-15T16:00:00Z').toISOString(),
      });
    });

    it('accepts them', () => {
      expect(result.success).toBe(true);
    });
  });

  describe('when the Shift lasts 17 hours', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T06:00:00Z',
        endsAt: '2026-07-15T23:00:00Z',
      });
    });

    it('rejects it with the too-long key on endsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endsAt'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the start is not on a quarter hour', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T08:10:00.000Z',
        endsAt: '2026-07-15T16:00:00.000Z',
      });
    });

    it('rejects it with the quarter-hour key on startsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['startsAt'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });

  describe('when the end has seconds', () => {
    beforeEach(() => {
      result = shiftRequestSchema.safeParse({
        staffMemberId,
        startsAt: '2026-07-15T08:00:00.000Z',
        endsAt: '2026-07-15T16:00:30.000Z',
      });
    });

    it('rejects it with the quarter-hour key on endsAt', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endsAt'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });
});

describe('shiftFormSchema', () => {
  const staffMemberId = STAFF_MEMBER_ID;
  const schema = shiftFormSchema(() => ({ timeZone: LONDON, closeDownMinutes: 60, days: [] }));
  let result: ReturnType<typeof schema.safeParse>;

  describe('when the form has a 20:00–02:00 Shift on a summer day', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '20:00',
        endTime: '02:00',
      });
    });

    it('gives the request body in UTC, ending the next morning', () => {
      expect(result.data).toEqual({
        staffMemberId,
        startsAt: '2026-07-15T19:00:00.000Z',
        endsAt: '2026-07-16T01:00:00.000Z',
        untilClose: false,
        roleId: null,
        notes: null,
      });
    });
  });

  describe('when the form has a Role and notes with spaces around them', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '18:00',
        endTime: '23:00',
        roleId: ROLE_ID,
        notes: ' Cash up at close ',
      });
    });

    it('sends the Role and the notes trimmed', () => {
      expect(result.data).toMatchObject({ roleId: ROLE_ID, notes: 'Cash up at close' });
    });
  });

  describe('when the Role and notes are left blank', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '18:00',
        endTime: '23:00',
        roleId: '',
        notes: '',
      });
    });

    it("sends no Role, so the Staff Member's usual Role is used, and no notes", () => {
      expect(result.data).toMatchObject({ roleId: null, notes: null });
    });
  });

  describe.each([{ field: 'notes', value: 'N'.repeat(501), message: 'validation.shiftNotesTooLong' }])(
    'when the $field is longer than allowed',
    ({ field, value, message }) => {
      beforeEach(() => {
        result = schema.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '18:00',
          endTime: '23:00',
          [field]: value,
        });
      });

      it('puts the too-long message on that field', () => {
        expect(result.error?.issues).toEqual([expect.objectContaining({ path: [field], message })]);
      });
    },
  );

  describe('when the form has a 17-hour Shift', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '06:00',
        endTime: '23:00',
      });
    });

    it('rejects it with the too-long key on the end time', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when the end time equals the start time', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '09:00',
        endTime: '09:00',
      });
    });

    it('treats it as 24 hours and rejects it as too long', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['endTime'], message: 'validation.shiftTooLong' }),
      ]);
    });
  });

  describe('when no Staff Member or start time is chosen', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId: '',
        date: '2026-07-15',
        startTime: '',
        endTime: '17:00',
      });
    });

    it('marks both as required', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['staffMemberId'], message: 'validation.required' }),
        expect.objectContaining({ path: ['startTime'], message: 'validation.required' }),
      ]);
    });
  });

  describe('when the start time is not on a quarter hour', () => {
    beforeEach(() => {
      result = schema.safeParse({
        staffMemberId,
        date: '2026-07-15',
        startTime: '09:10',
        endTime: '17:00',
      });
    });

    it('rejects it with the quarter-hour key on the start time', () => {
      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['startTime'], message: 'validation.shiftQuarterHour' }),
      ]);
    });
  });

  describe('when the Staff Member already has a Shift that day from 12:00 to 18:00', () => {
    const existing = {
      staffMemberId,
      startsAt: '2026-07-15T11:00:00.000Z',
      endsAt: '2026-07-15T17:00:00.000Z',
    };
    const schemaWithShift = shiftFormSchema(() => ({ timeZone: LONDON, closeDownMinutes: 60, days: [] }), [existing]);

    describe('when the new Shift overlaps it', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '17:00',
          endTime: '22:00',
        });
      });

      it('rejects it with the overlap key on the form as a whole', () => {
        expect(result.error?.issues).toEqual([
          expect.objectContaining({ path: ['root'], message: 'validation.shiftOverlaps' }),
        ]);
      });
    });

    describe('when the new Shift starts as it ends', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId,
          date: '2026-07-15',
          startTime: '18:00',
          endTime: '22:00',
        });
      });

      it('accepts it', () => {
        expect(result.success).toBe(true);
      });
    });

    describe('when the overlapping Shift is for another Staff Member', () => {
      beforeEach(() => {
        result = schemaWithShift.safeParse({
          staffMemberId: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a',
          date: '2026-07-15',
          startTime: '17:00',
          endTime: '22:00',
        });
      });

      it('accepts it', () => {
        expect(result.success).toBe(true);
      });
    });
  });
});

describe('shiftFormValues', () => {
  let values: ReturnType<typeof shiftFormValues>;

  describe('when an Overnight Shift runs from 20:00 to 02:00 on a summer evening', () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T19:00:00.000Z',
          endsAt: '2026-07-16T01:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: null,
        },
        timeZone: LONDON,
      });
    });

    it('gives its start day and wall-clock times in the Venue timezone', () => {
      expect(values).toEqual({
        staffMemberId: STAFF_MEMBER_ID,
        date: '2026-07-15',
        startTime: '20:00',
        endTime: '02:00',
        untilClose: false,
        roleId: ROLE_ID,
        notes: '',
      });
    });
  });

  describe('when the Shift has a Role and notes', () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T17:00:00.000Z',
          endsAt: '2026-07-15T22:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: 'Cash up at close',
        },
        timeZone: LONDON,
      });
    });

    it('fills them in', () => {
      expect(values).toMatchObject({ roleId: ROLE_ID, notes: 'Cash up at close' });
    });
  });

  describe("when the Shift has the Staff Member's usual Role", () => {
    beforeEach(() => {
      values = shiftFormValues({
        shift: {
          staffMemberId: STAFF_MEMBER_ID,
          startsAt: '2026-07-15T17:00:00.000Z',
          endsAt: '2026-07-15T22:00:00.000Z',
          untilClose: false,
          roleId: ROLE_ID,
          notes: null,
        },
        timeZone: LONDON,
        usualRoleId: ROLE_ID,
      });
    });

    it('leaves the Role on the usual one, so a Shift moved to someone else takes theirs', () => {
      expect(values).toMatchObject({ roleId: '' });
    });
  });
});
