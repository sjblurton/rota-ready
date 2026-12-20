import type { Logger } from 'pino';

export const GOV_UK_BANK_HOLIDAYS_URL = 'https://www.gov.uk/bank-holidays.json';

const FETCH_TIMEOUT_MS = 5000;

export type BankHolidayFetch = { ok: true; body: unknown } | { ok: false };

export interface BankHolidaySource {
  fetchBankHolidays(): Promise<BankHolidayFetch>;
}

type GovUkBankHolidaySourceArguments = { url: string; logger: Logger };

async function fetchFromGovUk({ url, logger }: GovUkBankHolidaySourceArguments): Promise<BankHolidayFetch> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) {
    logger.warn({ status: response.status }, 'Bank Holidays fetch failed');
    return { ok: false };
  }
  return { ok: true, body: await response.json() };
}

export function govUkBankHolidaySource({ url, logger }: GovUkBankHolidaySourceArguments): BankHolidaySource {
  return {
    async fetchBankHolidays() {
      try {
        return await fetchFromGovUk({ url, logger });
      } catch (error) {
        logger.warn({ err: error }, 'Bank Holidays fetch failed');
        return { ok: false };
      }
    },
  };
}
