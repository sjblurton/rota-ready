import type { BankHoliday, SpecialDayRequest } from '@rota-ready/shared';

export function withBankHoliday(request: SpecialDayRequest, bankHoliday: BankHoliday | null): SpecialDayRequest {
  const followsBankHoliday = request.repeatsEveryYear && bankHoliday?.date === request.date;
  return { ...request, followsBankHoliday };
}
