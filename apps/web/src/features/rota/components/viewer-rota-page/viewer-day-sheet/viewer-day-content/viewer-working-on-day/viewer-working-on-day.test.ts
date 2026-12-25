import { shiftResponse, type RotaView } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { viewerWorkingOnDay } from './viewer-working-on-day';

const LATE = { id: 'late', name: 'Ali Late' };
const SPLIT = { id: 'split', name: 'Sam Split' };
const OFF = { id: 'off', name: 'Pat Off' };

type ShiftArguments = { staffMemberId: string; startsAt: string };

function shift({ staffMemberId, startsAt }: ShiftArguments): RotaView['shifts'][number] {
  return {
    id: `${staffMemberId}-${startsAt}`,
    staffMemberId,
    startsAt,
    endsAt: startsAt,
    untilClose: false,
    started: false,
    role: 'Cook',
    response: shiftResponse.pending,
  };
}

describe('when a Manager with Can view opens a day in British Summer Time', () => {
  let working: ReturnType<typeof viewerWorkingOnDay>;

  beforeEach(() => {
    working = viewerWorkingOnDay({
      rota: {
        weekStart: '2027-06-14',
        status: 'published',
        staff: [LATE, OFF, SPLIT],
        shifts: [
          shift({ staffMemberId: LATE.id, startsAt: '2027-06-15T11:00:00.000Z' }),
          shift({ staffMemberId: SPLIT.id, startsAt: '2027-06-15T17:00:00.000Z' }),
          shift({ staffMemberId: SPLIT.id, startsAt: '2027-06-14T23:30:00.000Z' }),
          shift({ staffMemberId: OFF.id, startsAt: '2027-06-15T23:30:00.000Z' }),
        ],
        closedDates: [],
        bankHolidays: [],
        specialDays: [],
      },
      date: '2027-06-15',
      timeZone: 'Europe/London',
      formatTimes: ({ startsAt }) => startsAt,
    });
  });

  it("lists the people whose Shifts start that day in the Venue's time zone, by first start time", () => {
    expect(working.map(({ staffMember }) => staffMember.name)).toEqual(['Sam Split', 'Ali Late']);
  });

  it('keeps both halves of a split Shift, in start order', () => {
    expect(working[0]?.shifts.map(({ times }) => times)).toEqual([
      '2027-06-14T23:30:00.000Z',
      '2027-06-15T17:00:00.000Z',
    ]);
  });
});
