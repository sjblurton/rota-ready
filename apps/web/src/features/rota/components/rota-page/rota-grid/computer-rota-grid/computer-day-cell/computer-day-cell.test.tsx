import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { ComputerDayCell } from './computer-day-cell';

const DAY = { date: '2026-11-16', isToday: false, isPast: false, isClosed: false, bankHolidayTitle: null };
const MORNINGS = {
  allDay: false,
  dates: [],
  everyWeek: [
    {
      id: '8a0c2b1e-5d4f-4e7a-9c3b-2f6d1a9e4b70',
      staffMemberId: '1c9d7e52-0b3a-4f86-a1d4-6e2b8c5f9a13',
      days: 'monday' as const,
      startsAt: null,
      endsAt: '12:00',
    },
  ],
};
const FROM_NINE = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const FROM_NOON = { startsAt: '2026-11-16T12:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

type CellOfArguments = { isClosed?: boolean; shifts: (typeof FROM_NINE)[] };

function cellOf({ isClosed = false, shifts }: CellOfArguments) {
  const html = renderToStaticMarkup(
    <table>
      <tbody>
        <tr>
          <ComputerDayCell
            venueId="venue"
            day={{ ...DAY, isClosed }}
            unavailable={MORNINGS}
            shifts={shifts}
            timeZone="Europe/London"
          >
            {null}
          </ComputerDayCell>
        </tr>
      </tbody>
    </table>,
  );
  return {
    text: html.replaceAll(/<[^>]+>/g, ''),
    classes: /<td[^>]*class="([^"]*)"/.exec(html)?.[1]?.split(' ') ?? [],
  };
}

describe('when a day Unavailable for part of it has no Shift', () => {
  let cell: ReturnType<typeof cellOf>;

  beforeAll(() => {
    cell = cellOf({ shifts: [] });
  });

  it('is split corner to corner, half red', () => {
    expect(cell.classes).toEqual(expect.arrayContaining(['bg-linear-to-br', 'from-unavailable', 'to-transparent']));
  });

  it('says when in words', () => {
    expect(cell.text).toBe('before 12:00');
  });
});

describe('when a Shift on the day is clear of the Unavailable time', () => {
  let cell: ReturnType<typeof cellOf>;

  beforeAll(() => {
    cell = cellOf({ shifts: [FROM_NOON] });
  });

  it('has no red', () => {
    expect(cell.classes.filter((name) => name.includes('unavailable'))).toEqual([]);
  });

  it('still says when', () => {
    expect(cell.text).toBe('before 12:00');
  });
});

describe('when a Shift on the day overlaps the Unavailable time', () => {
  let cell: ReturnType<typeof cellOf>;

  beforeAll(() => {
    cell = cellOf({ shifts: [FROM_NINE] });
  });

  it('is filled red as a problem', () => {
    expect(cell.classes).toContain('day-unavailable-part');
  });
});

describe('when the Venue is closed on a day Unavailable for part of it', () => {
  let cell: ReturnType<typeof cellOf>;

  beforeAll(() => {
    cell = cellOf({ isClosed: true, shifts: [] });
  });

  it('looks closed, with no red, as on a phone', () => {
    expect(cell.classes.filter((name) => name.includes('unavailable'))).toEqual([]);
  });
});
