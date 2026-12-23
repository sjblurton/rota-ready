import type { RotaSpecialDay } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';

export type DayAboutPart =
  | { kind: 'today' }
  | { kind: 'bankHoliday'; title: string }
  | { kind: 'specialDay'; name: string | null; changedPeriods: RotaSpecialDay['changedPeriods'] }
  | { kind: 'closed' };

type DayAboutPartsArguments = { day: RotaDay | undefined; specialDay: RotaSpecialDay | undefined };

export function dayAboutParts({ day, specialDay }: DayAboutPartsArguments): DayAboutPart[] {
  const parts: DayAboutPart[] = [];
  if (day?.isToday) {
    parts.push({ kind: 'today' });
  }
  if (day?.bankHolidayTitle) {
    parts.push({ kind: 'bankHoliday', title: day.bankHolidayTitle });
  }
  const saysMoreThanTheBankHoliday =
    specialDay && (specialDay.changedPeriods.length > 0 || specialDay.name !== day?.bankHolidayTitle);
  if (saysMoreThanTheBankHoliday) {
    parts.push({ kind: 'specialDay', name: specialDay.name, changedPeriods: specialDay.changedPeriods });
  }
  if (day?.isClosed) {
    parts.push({ kind: 'closed' });
  }
  return parts;
}
