import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaGridData } from '../../use-rota-grid-data/use-rota-grid-data';
import { workingOnDay } from '@/features/rota/utils/working-on-day/working-on-day';
import { notWorkingOnDay, type DayPerson } from '../day-people/day-people';

type UseDayPeopleArguments = { rotaRef: RotaRef; today: string; date: string };

export function useDayPeople({ rotaRef, today, date }: UseDayPeopleArguments) {
  const isPhone = usePhoneLayout();
  const {
    rows,
    removedFromRota,
    shiftsIn,
    removedShiftsIn,
    otherDepartmentShiftsIn,
    unavailableOn,
    hours,
    restWarnings,
  } = useRotaGridData({ rotaRef, today });
  const people: DayPerson[] = rows
    .map((staffMember) => ({
      staffMember,
      shifts: shiftsIn({ staffMemberId: staffMember.id, day: date }),
      removed: isPhone ? removedShiftsIn({ staffMemberId: staffMember.id, day: date }) : [],
      isRemovedFromRota: removedFromRota.has(staffMember.id),
      elsewhere: otherDepartmentShiftsIn({ staffMemberId: staffMember.id, day: date }),
      unavailable: unavailableOn({ staffMemberId: staffMember.id, localDate: date }),
      hours: hours.find(({ staffMemberId }) => staffMemberId === staffMember.id),
    }))
    .filter(({ isRemovedFromRota, removed }) => !isRemovedFromRota || removed.length > 0);
  return {
    working: workingOnDay(people),
    notWorking: notWorkingOnDay(people),
    restWarnings: isPhone ? restWarnings : [],
  };
}
