import {
  addDays,
  isLocalDate,
  localDateOf,
  weekDays,
  type BankHoliday,
  type BankHolidayArea,
  type BankHolidays,
} from '@rota-ready/shared';
import type { Logger } from 'pino';
import { z } from 'zod';
import type { Venue } from '#src/generated/prisma/client.js';
import type { BankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import {
  bankHolidayCopySchema,
  delayBankHolidayRefresh,
  findBankHolidayCopy,
  saveBankHolidayCopy,
} from './bank-holiday-data.js';

const HOUR_MS = 3_600_000;
const REFRESH_AFTER_MS = 24 * HOUR_MS;
const RETRY_AFTER_FAILURE_MS = HOUR_MS;
const UPCOMING_DAYS = 30;
const UPCOMING_AT_LEAST = 3;

const govUkEventSchema = z.object({ title: z.string().trim().min(1), date: z.string().refine(isLocalDate) });
const govUkDivisionSchema = z.object({ events: z.array(govUkEventSchema) });

function bankHolidaysOf({ events }: z.infer<typeof govUkDivisionSchema>): BankHoliday[] {
  return events.map(({ date, title }) => ({ date, title })).toSorted((a, b) => a.date.localeCompare(b.date));
}

const govUkBankHolidaysSchema = z
  .object({
    'england-and-wales': govUkDivisionSchema,
    scotland: govUkDivisionSchema,
    'northern-ireland': govUkDivisionSchema,
  })
  .transform((divisions): BankHolidaysByArea => ({
    england_and_wales: bankHolidaysOf(divisions['england-and-wales']),
    scotland: bankHolidaysOf(divisions.scotland),
    northern_ireland: bankHolidaysOf(divisions['northern-ireland']),
  }));

type BankHolidaysByArea = z.infer<typeof bankHolidayCopySchema>;

export type BankHolidayVenue = Pick<Venue, 'id' | 'timeZone' | 'bankHolidayArea'>;

function splitUpcoming(today: string, bankHolidays: BankHoliday[]): Pick<BankHolidays, 'upcoming' | 'later'> {
  const end = addDays(today, UPCOMING_DAYS);
  const fromToday = bankHolidays.filter(({ date }) => date >= today);
  const upcomingCount = Math.max(UPCOMING_AT_LEAST, fromToday.filter(({ date }) => date < end).length);
  return { upcoming: fromToday.slice(0, upcomingCount), later: fromToday.slice(upcomingCount) };
}

type CreateBankHolidayServiceArguments = {
  db: Db;
  clock: Clock;
  source: BankHolidaySource;
  logger: Logger;
};

export function createBankHolidayService({ db, clock, source, logger }: CreateBankHolidayServiceArguments) {
  function later(ms: number): Date {
    return new Date(clock.now().getTime() + ms);
  }

  async function fetchedBankHolidays(): Promise<BankHolidaysByArea | null> {
    const fetched = await source.fetchBankHolidays();
    if (!fetched.ok) {
      return null;
    }
    const parsed = govUkBankHolidaysSchema.safeParse(fetched.body);
    if (parsed.success) {
      return parsed.data;
    }
    logger.warn({ issues: parsed.error.issues.length }, 'Bank Holidays from gov.uk were not in the expected shape');
    return null;
  }

  async function bankHolidaysByArea(): Promise<BankHolidaysByArea | null> {
    const copy = await findBankHolidayCopy(db);
    if (copy && copy.refreshAfter > clock.now()) {
      return bankHolidayCopySchema.parse(copy.bankHolidays);
    }
    const fetched = await fetchedBankHolidays();
    if (fetched) {
      await saveBankHolidayCopy(db, fetched, later(REFRESH_AFTER_MS));
      return fetched;
    }
    if (!copy) {
      return null;
    }
    await delayBankHolidayRefresh(db, later(RETRY_AFTER_FAILURE_MS));
    return bankHolidayCopySchema.parse(copy.bankHolidays);
  }

  async function bankHolidaysIn(area: BankHolidayArea): Promise<BankHoliday[]> {
    const byArea = await bankHolidaysByArea();
    return byArea?.[area] ?? [];
  }

  async function shownTo(venue: BankHolidayVenue): Promise<BankHolidays> {
    const today = localDateOf(clock.now(), venue.timeZone);
    return { area: venue.bankHolidayArea, ...splitUpcoming(today, await bankHolidaysIn(venue.bankHolidayArea)) };
  }

  return {
    shownTo,

    allOf(venue: BankHolidayVenue): Promise<BankHoliday[]> {
      return bankHolidaysIn(venue.bankHolidayArea);
    },

    async inWeek(venue: BankHolidayVenue, weekStart: string): Promise<BankHoliday[]> {
      const days = weekDays(weekStart);
      const bankHolidays = await bankHolidaysIn(venue.bankHolidayArea);
      return bankHolidays.filter(({ date }) => days.includes(date));
    },
  };
}

export type BankHolidayService = ReturnType<typeof createBankHolidayService>;
