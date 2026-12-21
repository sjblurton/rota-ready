import { addDays } from '@rota-ready/shared';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaGridData } from '../../use-rota-grid-data/use-rota-grid-data';
import { notWorkingOnDay, workingOnDay, type DayPerson } from '../day-people/day-people';

type UseDayPeopleArguments = { rotaRef: RotaRef; today: string; date: string };

export function useDayPeople({ rotaRef, today, date }: UseDayPeopleArguments) {
  const { days, rows, removedFromRota, shiftsIn, unavailableOn, hours } = useRotaGridData({ rotaRef, today });
  const people: DayPerson[] = rows
    .filter(({ id }) => !removedFromRota.has(id))
    .map((staffMember) => ({
      staffMember,
      shifts: shiftsIn({ staffMemberId: staffMember.id, day: date }),
      unavailable: unavailableOn({ staffMemberId: staffMember.id, localDate: date }),
      hours: hours.find(({ staffMemberId }) => staffMemberId === staffMember.id),
    }));
  const isInWeek = (day: string) => days.some((each) => each.date === day);
  return {
    working: workingOnDay(people),
    notWorking: notWorkingOnDay(people),
    hasPreviousDay: isInWeek(addDays(date, -1)),
    hasNextDay: isInWeek(addDays(date, 1)),
  };
}
