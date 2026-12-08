import { addDays, type BankHoliday, type ShiftNeed, type UnavailableDate } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  bankHolidayWeekendsTouching,
  draftPrompt,
  DRAFT_SYSTEM_PROMPT,
  firstWeekOfYearBefore,
  repeatingSpecialDaysIn,
  weeksAYearAgoOf,
  type BankHolidayWeekend,
  type DraftPrompt,
  type RepeatingSpecialDay,
  type ShiftToDraftAround,
  type StaffMemberToDraft,
  type WeekToDraft,
} from './draft-prompt.js';

const TIME_ZONE = 'Europe/London';
const KITCHEN = { id: '0b8e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d', name: 'Kitchen' };
const BAR = { id: '5f6e7d8c-9b0a-4c1d-8e2f-3a4b5c6d7e8f', name: 'Bar' };
const CHEF = { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c51', name: 'Chef' };
const HEAD_CHEF = { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c52', name: 'Head Chef' };
const KITCHEN_PORTER = { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c53', name: 'Kitchen Porter' };
const CHRISTMAS_WEEK = '2026-12-21';
const CHRISTMAS = { title: 'Christmas Day', date: '2026-12-25' };
const BOXING_DAY = { title: 'Boxing Day', date: '2026-12-28' };
const LAST_CHRISTMAS = { title: 'Christmas Day', date: '2025-12-25' };
const LAST_BOXING_DAY = { title: 'Boxing Day', date: '2025-12-26' };
const NEW_YEARS_DAY = { title: 'New Year’s Day', date: '2027-01-01' };
const DENTIST: UnavailableDate = {
  id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  staffMemberId: 'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f',
  firstDate: '2026-12-23',
  lastDate: '2026-12-23',
  note: 'Root canal at the dentist',
};

const PRIYA: StaffMemberToDraft = {
  id: 'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f',
  name: 'Priya Shah',
  roles: ['Head Chef'],
  usualRole: 'Head Chef',
  targetHours: 40,
  maximumHours: 48,
  note: 'Prefers early starts',
  unavailable: { dates: [DENTIST], everyWeek: [] },
};
const TOM: StaffMemberToDraft = {
  id: 'd4e5f6a7-b8c9-4d0e-8f1a-2b3c4d5e6f7a',
  name: 'Tom Okafor',
  roles: ['Chef', 'Kitchen Porter'],
  usualRole: 'Chef',
  targetHours: 37.5,
  maximumHours: null,
  note: null,
  unavailable: { dates: [], everyWeek: [{ days: 'monday_to_friday', startsAt: null, endsAt: '12:00' }] },
};

function shiftOf(
  staffMember: { id: string; name: string },
  startsAt: string,
  endsAt: string,
  { department = KITCHEN, role = 'Chef', archivedAt = null as Date | null, untilClose = false } = {},
): ShiftToDraftAround {
  return {
    staffMemberId: staffMember.id,
    staffMember: { name: staffMember.name, archivedAt },
    departmentId: department.id,
    department: { name: department.name },
    role: { name: role },
    startsAt: new Date(startsAt),
    endsAt: new Date(endsAt),
    untilClose,
  };
}

function weekOf(weekStart: string, rest: Partial<WeekToDraft> = {}): WeekToDraft {
  return {
    venue: { name: 'The Red Lion', timeZone: TIME_ZONE },
    department: KITCHEN,
    weekStart,
    roles: [CHEF, HEAD_CHEF, KITCHEN_PORTER],
    shiftNeeds: [],
    departmentClose: {
      timeZone: TIME_ZONE,
      periods: [2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, opensAt: '12:00', closesAt: '22:00' })),
      specialDays: [],
      closeDownMinutes: 30,
    },
    specialDays: [],
    bankHolidays: [],
    staff: [PRIYA, TOM],
    shifts: [],
    pastWeeks: [],
    weeksAYearAgo: [],
    yearInHours: [],
    bankHolidayWeekends: [],
    specialDaysLastTime: [],
    previousDraft: [],
    instructions: [],
    ...rest,
  };
}

function blockOf(prompt: string, tag: string) {
  return new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`).exec(prompt)?.[1] ?? '';
}

describe('draftPrompt', () => {
  let drafted: DraftPrompt;

  describe('when the Week has a closed Monday, Christmas Day and a Special Day closing Boxing Day eve', () => {
    beforeEach(() => {
      const quizNight = { date: '2026-12-23', note: 'Quiz night', periods: [{ opensAt: '12:00', closesAt: '00:00' }] };
      const closedForStaffParty = { date: '2026-12-27', note: 'Staff party', periods: [] };
      const week = weekOf(CHRISTMAS_WEEK, {
        bankHolidays: [LAST_CHRISTMAS, LAST_BOXING_DAY, CHRISTMAS, BOXING_DAY, NEW_YEARS_DAY],
        specialDays: [quizNight, closedForStaffParty],
      });
      week.departmentClose.specialDays = [quizNight, closedForStaffParty];
      drafted = draftPrompt(week);
    });

    it('gives the fixed system prompt', () => {
      expect(drafted.system).toBe(DRAFT_SYSTEM_PROMPT);
    });

    it('names and dates each day with its Opening Hours, after Special Days, its closed days and its Bank Holidays', () => {
      expect(blockOf(drafted.prompt, 'week').split('\n').filter((line) => line.startsWith('- ') && line.includes('(2026-'))).toEqual([
        '- Mon 21 Dec (2026-12-21): closed, as every week on this day',
        '- Tue 22 Dec (2026-12-22): open 12:00–22:00',
        '- Wed 23 Dec (2026-12-23): open 12:00–00:00; Special Day: Quiz night',
        '- Thu 24 Dec (2026-12-24): open 12:00–22:00',
        '- Fri 25 Dec (2026-12-25): open 12:00–22:00; Bank Holiday: Christmas Day',
        '- Sat 26 Dec (2026-12-26): open 12:00–22:00',
        '- Sun 27 Dec (2026-12-27): closed for a Special Day; Special Day: Staff party',
      ]);
    });

    it('gives the Close-down Time', () => {
      expect(blockOf(drafted.prompt, 'week')).toContain('Close-down Time: 30 minutes after closing');
    });

    it('names the Bank Holiday weekends touching the Week, and not New Year’s Day', () => {
      expect(blockOf(drafted.prompt, 'week')).toContain(
        [
          'Bank Holiday weekends touching this Week:',
          '- Christmas Day: Tue, 22 Dec 2026 to Fri, 25 Dec 2026',
          '- Boxing Day: Fri, 25 Dec 2026 to Mon, 28 Dec 2026',
        ].join('\n'),
      );
    });
  });

  describe('when the Week has Shift Needs on a usual day, on a Special Day with its own hours, from opening, and on a closed Special Day', () => {
    function shiftNeed(
      weekday: ShiftNeed['weekday'],
      role: { id: string },
      startTime: string | null,
      endTime: string | null,
      headcount = 1,
    ): ShiftNeed {
      return { id: `${role.id}-${weekday}`, weekday, roleId: role.id, startTime, endTime, headcount };
    }

    beforeEach(() => {
      const quizNight = { date: '2026-12-23', note: 'Quiz night', periods: [{ opensAt: '17:00', closesAt: '23:00' }] };
      const closedForStaffParty = { date: '2026-12-27', note: 'Staff party', periods: [] };
      const week = weekOf(CHRISTMAS_WEEK, {
        specialDays: [quizNight, closedForStaffParty],
        shiftNeeds: [
          shiftNeed(2, CHEF, '09:00', '17:00', 2),
          shiftNeed(3, HEAD_CHEF, null, null),
          shiftNeed(4, KITCHEN_PORTER, null, '15:00'),
          shiftNeed(7, CHEF, '10:00', '16:00'),
        ],
      });
      week.departmentClose.specialDays = [quizNight, closedForStaffParty];
      drafted = draftPrompt(week);
    });

    it('resolves each Shift Need on its date, by Role name, with From opening at that day\'s first opening', () => {
      expect(blockOf(drafted.prompt, 'shift_needs').split('\n')).toEqual([
        '- Mon 21 Dec (2026-12-21): (none)',
        '- Tue 22 Dec (2026-12-22):',
        '  - 2 Chef, 09:00–17:00',
        '- Wed 23 Dec (2026-12-23):',
        '  - 1 Head Chef, 17:00–close (from opening)',
        '- Thu 24 Dec (2026-12-24):',
        '  - 1 Kitchen Porter, 12:00–15:00 (from opening)',
        '- Fri 25 Dec (2026-12-25): (none)',
        '- Sat 26 Dec (2026-12-26): (none)',
        '- Sun 27 Dec (2026-12-27): (none)',
      ]);
    });

    it('tells the AI they are the minimum people wanted per Role and time, counting any Role a Staff Member can work', () => {
      expect([
        drafted.system.includes('the minimum people wanted per Role and time'),
        drafted.system.includes('a Staff Member can be given any Role they can work'),
      ]).toEqual([true, true]);
    });
  });

  describe('when the Week has two Staff Members, one with a dated Unavailable entry and one Unavailable every weekday morning', () => {
    beforeEach(() => {
      drafted = draftPrompt(weekOf(CHRISTMAS_WEEK));
    });

    it('lists each by a short key with their Roles, usual Role, Hours and Unavailable worked out for the Week', () => {
      expect(blockOf(drafted.prompt, 'staff').split('\n')).toEqual([
        '- s1: Priya Shah; can work: Head Chef; usual Role: Head Chef; Target Hours: 40; Maximum Hours: 48; Unavailable this Week: Wed 23 Dec all day',
        '- s2: Tom Okafor; can work: Chef, Kitchen Porter; usual Role: Chef; Target Hours: 37.5; Maximum Hours: not set; Unavailable this Week: Mon 21 Dec until 12:00, Tue 22 Dec until 12:00, Wed 23 Dec until 12:00, Thu 24 Dec until 12:00, Fri 25 Dec until 12:00',
      ]);
    });

    it('maps each short key back to its Staff Member', () => {
      expect([...drafted.staffIdOf]).toEqual([
        ['s1', PRIYA.id],
        ['s2', TOM.id],
      ]);
    });

    it('puts Staff Member notes in their own block, by key', () => {
      expect(blockOf(drafted.prompt, 'staff_notes')).toBe('- s1: Prefers early starts');
    });

    it("gives no ID and no dated Unavailable entry's note", () => {
      const secrets = [PRIYA.id, TOM.id, KITCHEN.id, DENTIST.id, DENTIST.note ?? ''];
      expect(secrets.filter((secret) => drafted.prompt.includes(secret) || drafted.system.includes(secret))).toEqual([]);
    });

    it('marks every tagged block as data, not instructions', () => {
      const tags = [...drafted.prompt.matchAll(/^<(\w+)>$/gm)].map(([, tag]) => `<${tag}>`);
      expect(tags.filter((tag) => !drafted.system.includes(tag))).toEqual([]);
    });
  });

  describe('when the Week has the October clock change, with Shifts the Sunday before, this Week and the Monday after', () => {
    beforeEach(() => {
      drafted = draftPrompt(
        weekOf('2026-10-19', {
          shifts: [
            shiftOf(TOM, '2026-10-18T08:00:00.000Z', '2026-10-18T16:00:00.000Z'),
            shiftOf(TOM, '2026-10-24T08:00:00.000Z', '2026-10-24T16:00:00.000Z'),
            shiftOf(PRIYA, '2026-10-24T19:00:00.000Z', '2026-10-25T02:00:00.000Z', { department: BAR, role: 'Bartender' }),
            shiftOf(TOM, '2026-10-25T09:00:00.000Z', '2026-10-25T17:00:00.000Z', { untilClose: true }),
            shiftOf(TOM, '2026-10-26T09:00:00.000Z', '2026-10-26T17:00:00.000Z'),
          ],
        }),
      );
    });

    it("lists them by key in the Venue's local time, grouped around the Week, naming other Departments", () => {
      expect(blockOf(drafted.prompt, 'shifts').split('\n')).toEqual([
        'The Sunday before the Week:',
        '- Sun 18 Oct (2026-10-18), 09:00–17:00: s2, Chef',
        'This Week:',
        '- Sat 24 Oct (2026-10-24), 09:00–17:00: s2, Chef',
        '- Sat 24 Oct (2026-10-24), 20:00–02:00 (+1): s1, Bartender, Bar Department',
        '- Sun 25 Oct (2026-10-25), 09:00–17:00 (until close): s2, Chef',
        'The Monday after the Week:',
        '- Mon 26 Oct (2026-10-26), 09:00–17:00: s2, Chef',
      ]);
    });
  });

  describe('when there are ten Published Weeks, out of order, one empty, and one with a Staff Member who has left', () => {
    const BEN = { id: 'e5f6a7b8-c9d0-4e1f-8a2b-3c4d5e6f7a8b', name: 'Ben Carter' };

    beforeEach(() => {
      const weekStarts = Array.from({ length: 10 }, (_, index) => addDays('2026-10-05', 7 * index));
      const pastWeeks = weekStarts.map((weekStart) => ({
        weekStart,
        shifts: [
          shiftOf(TOM, `${addDays(weekStart, 1)}T11:00:00.000Z`, `${addDays(weekStart, 1)}T19:00:00.000Z`),
          ...(weekStart === '2026-12-07'
            ? [shiftOf(BEN, '2026-12-09T12:00:00.000Z', '2026-12-09T18:00:00.000Z', { archivedAt: new Date('2026-12-10T00:00:00.000Z') })]
            : []),
        ],
      }));
      drafted = draftPrompt(
        weekOf(CHRISTMAS_WEEK, {
          pastWeeks: [...pastWeeks.slice(5), { weekStart: '2026-12-14', shifts: [] }, ...pastWeeks.slice(0, 5)],
        }),
      );
    });

    it('lists the 8 most recent Weeks with Shifts, most recent first', () => {
      expect([...blockOf(drafted.prompt, 'past_weeks').matchAll(/^Week of (.*):$/gm)].map(([, week]) => week)).toEqual([
        'Mon, 7 Dec 2026',
        'Mon, 30 Nov 2026',
        'Mon, 23 Nov 2026',
        'Mon, 16 Nov 2026',
        'Mon, 9 Nov 2026',
        'Mon, 2 Nov 2026',
        'Mon, 26 Oct 2026',
        'Mon, 19 Oct 2026',
      ]);
    });

    it('shows the Staff Member who has left by name, marked "(left)"', () => {
      expect(blockOf(drafted.prompt, 'past_weeks')).toContain('- Wed 9 Dec, 12:00–18:00: Ben Carter (left), Chef');
    });
  });

  describe('when there are no Published Weeks with Shifts', () => {
    beforeEach(() => {
      drafted = draftPrompt(weekOf(CHRISTMAS_WEEK, { pastWeeks: [{ weekStart: '2026-12-14', shifts: [] }] }));
    });

    it('says so', () => {
      expect(blockOf(drafted.prompt, 'past_weeks')).toBe('(no Published Weeks with Shifts yet)');
    });
  });

  describe('when there are Published Weeks around graduation week last year, out of order, one empty', () => {
    beforeEach(() => {
      drafted = draftPrompt(
        weekOf('2026-07-06', {
          weeksAYearAgo: [
            { weekStart: '2025-07-14', shifts: [] },
            { weekStart: '2025-07-07', shifts: [shiftOf(TOM, '2025-07-10T16:00:00.000Z', '2025-07-10T21:00:00.000Z')] },
            {
              weekStart: '2025-06-30',
              shifts: [shiftOf(PRIYA, '2025-07-06T10:00:00.000Z', '2025-07-06T18:00:00.000Z', { role: 'Head Chef' })],
            },
          ],
        }),
      );
    });

    it('lists the Weeks with Shifts a year ago, oldest first, with each Staff Member by key', () => {
      expect(blockOf(drafted.prompt, 'a_year_ago').split('\n')).toEqual([
        'Week of Mon, 30 Jun 2025:',
        '- Sun 6 Jul, 11:00–19:00: s1, Head Chef',
        'Week of Mon, 7 Jul 2025:',
        '- Thu 10 Jul, 17:00–22:00: s2, Chef',
      ]);
    });
  });

  describe('when there are no Published Weeks from this time last year', () => {
    beforeEach(() => {
      drafted = draftPrompt(weekOf('2026-07-06'));
    });

    it('says so', () => {
      expect(blockOf(drafted.prompt, 'a_year_ago')).toBe('(no Published Weeks from this time last year)');
    });
  });

  describe('when the Department has Published Weeks over the year before, out of order, one with no Shifts', () => {
    beforeEach(() => {
      const timesOf = (startsAt: string, endsAt: string) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) });
      drafted = draftPrompt(
        weekOf('2026-07-06', {
          yearInHours: [
            {
              weekStart: '2025-07-14',
              shifts: [
                timesOf('2025-07-15T10:00:00.000Z', '2025-07-15T18:00:00.000Z'),
                timesOf('2025-07-16T16:00:00.000Z', '2025-07-16T21:30:00.000Z'),
              ],
            },
            { weekStart: '2025-07-07', shifts: [timesOf('2025-07-08T10:00:00.000Z', '2025-07-08T11:00:00.000Z')] },
            { weekStart: '2026-01-05', shifts: [] },
          ],
        }),
      );
    });

    it('gives each Week its Shifts and hours worked, rounded to the hour, oldest first', () => {
      expect(blockOf(drafted.prompt, 'year_in_hours').split('\n')).toEqual([
        'w/c 7 Jul 2025: 1 Shift, 1 hour',
        'w/c 14 Jul 2025: 2 Shifts, 14 hours',
        'w/c 5 Jan 2026: 0 Shifts, 0 hours',
      ]);
    });
  });

  describe('when the Department has no Published Weeks in the year before', () => {
    beforeEach(() => {
      drafted = draftPrompt(weekOf('2026-07-06'));
    });

    it('says so', () => {
      expect(blockOf(drafted.prompt, 'year_in_hours')).toBe('(no Published Weeks in the 52 Weeks before this one)');
    });
  });

  describe("when the Week touches Christmas weekend, with last year's Shifts, and a repeating Special Day", () => {
    beforeEach(() => {
      const weekend: BankHolidayWeekend = {
        bankHoliday: CHRISTMAS,
        firstDay: '2026-12-22',
        lastYear: { ...LAST_CHRISTMAS, firstDay: '2025-12-22' },
      };
      const christmasEve: RepeatingSpecialDay = { date: '2026-12-24', note: 'Christmas Eve', lastTime: '2025-12-24' };
      drafted = draftPrompt(
        weekOf(CHRISTMAS_WEEK, {
          bankHolidays: [LAST_CHRISTMAS, CHRISTMAS],
          bankHolidayWeekends: [
            { weekend, shiftsLastYear: [shiftOf(PRIYA, '2025-12-24T10:00:00.000Z', '2025-12-24T16:00:00.000Z', { role: 'Head Chef' })] },
          ],
          specialDaysLastTime: [
            { specialDay: christmasEve, shifts: [shiftOf(TOM, '2025-12-24T12:00:00.000Z', '2025-12-24T20:00:00.000Z')] },
          ],
        }),
      );
    });

    it("gives last year's Published Shifts for that weekend", () => {
      expect(blockOf(drafted.prompt, 'bank_holiday_weekends').split('\n')).toEqual([
        "Christmas Day Fri, 25 Dec 2026: last year's weekend, Mon, 22 Dec 2025 to Thu, 25 Dec 2025, had these Published Shifts:",
        '- Wed 24 Dec, 10:00–16:00: s1, Head Chef',
      ]);
    });

    it("gives the Special Day's Shifts from last time", () => {
      expect(blockOf(drafted.prompt, 'special_days_last_time').split('\n')).toEqual([
        'Christmas Eve on Thu, 24 Dec 2026 was last on Wed, 24 Dec 2025, with these Published Shifts:',
        '- Wed 24 Dec, 12:00–20:00: s2, Chef',
      ]);
    });
  });
});

describe('weeksAYearAgoOf', () => {
  let weekStarts: string[];

  describe('when the Week starts on Monday 6 July 2026', () => {
    beforeEach(() => {
      weekStarts = weeksAYearAgoOf('2026-07-06');
    });

    it('gives the Monday 52 Weeks earlier and the Weeks either side of it', () => {
      expect(weekStarts).toEqual(['2025-06-30', '2025-07-07', '2025-07-14']);
    });
  });
});

describe('firstWeekOfYearBefore', () => {
  let weekStart: string;

  describe('when the Week starts on Monday 6 July 2026', () => {
    beforeEach(() => {
      weekStart = firstWeekOfYearBefore('2026-07-06');
    });

    it('gives the Monday 52 Weeks earlier', () => {
      expect(weekStart).toBe('2025-07-07');
    });
  });
});

describe('bankHolidayWeekendsTouching', () => {
  let weekends: BankHolidayWeekend[];

  describe.each([
    ['Christmas Day on its Friday', CHRISTMAS_WEEK, [LAST_CHRISTMAS, CHRISTMAS]],
    ['a Bank Holiday the next Tuesday, whose weekend starts on its Saturday', CHRISTMAS_WEEK, [LAST_CHRISTMAS, { ...CHRISTMAS, date: '2026-12-29' }]],
  ])('when the Week has %s', (_case, weekStart, bankHolidays: BankHoliday[]) => {
    beforeEach(() => {
      weekends = bankHolidayWeekendsTouching(weekStart, bankHolidays);
    });

    it("includes that weekend and last year's", () => {
      expect(weekends.map(({ bankHoliday, lastYear }) => [bankHoliday.date, lastYear?.firstDay])).toEqual([
        [bankHolidays[1]?.date, '2025-12-22'],
      ]);
    });
  });

  describe('when the only Bank Holiday is on the Thursday after the Week', () => {
    beforeEach(() => {
      weekends = bankHolidayWeekendsTouching(CHRISTMAS_WEEK, [{ ...CHRISTMAS, date: '2026-12-31' }]);
    });

    it('includes none', () => {
      expect(weekends).toEqual([]);
    });
  });

  describe('when there is no Bank Holiday of that name last year', () => {
    beforeEach(() => {
      weekends = bankHolidayWeekendsTouching(CHRISTMAS_WEEK, [CHRISTMAS]);
    });

    it('includes the weekend with no last year', () => {
      expect(weekends).toEqual([{ bankHoliday: CHRISTMAS, firstDay: '2026-12-22', lastYear: null }]);
    });
  });
});

describe('repeatingSpecialDaysIn', () => {
  let repeating: RepeatingSpecialDay[];

  describe('when a Special Day added last year repeats every year, and another does not', () => {
    beforeEach(() => {
      repeating = repeatingSpecialDaysIn(CHRISTMAS_WEEK, [
        { date: '2025-12-24', note: 'Christmas Eve', periods: [], repeatsEveryYear: true },
        { date: '2026-12-26', note: 'Darts final', periods: [], repeatsEveryYear: false },
      ]);
    });

    it('gives the repeating one with the date it was last on', () => {
      expect(repeating).toEqual([{ date: '2026-12-24', note: 'Christmas Eve', lastTime: '2025-12-24' }]);
    });
  });

  describe('when a repeating Special Day was first added this year', () => {
    beforeEach(() => {
      repeating = repeatingSpecialDaysIn(CHRISTMAS_WEEK, [
        { date: '2026-12-24', note: 'Christmas Eve', periods: [], repeatsEveryYear: true },
      ]);
    });

    it('gives none, as there was no last time', () => {
      expect(repeating).toEqual([]);
    });
  });

  describe('when a Special Day follows a Bank Holiday that moves to the Monday this year', () => {
    beforeEach(() => {
      repeating = repeatingSpecialDaysIn('2026-12-28', [
        {
          date: '2025-12-26',
          note: 'Boxing Day',
          periods: [],
          repeatsEveryYear: true,
          followsBankHoliday: { title: 'Boxing Day', dates: ['2025-12-26', '2026-12-28'] },
        },
      ]);
    });

    it("gives it with last year's date", () => {
      expect(repeating).toEqual([{ date: '2026-12-28', note: 'Boxing Day', lastTime: '2025-12-26' }]);
    });
  });
});
