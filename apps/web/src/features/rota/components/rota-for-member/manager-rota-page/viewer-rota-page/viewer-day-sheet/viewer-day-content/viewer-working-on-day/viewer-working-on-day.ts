import { localDateOf, type RotaView, type ViewedShift } from '@rota-ready/shared';
import { workingOnDay } from '@/features/rota/utils/working-on-day/working-on-day';

type ViewerWorkingOnDayArguments = {
  rota: RotaView;
  date: string;
  timeZone: string;
  formatTimes: (shift: ViewedShift) => string;
};

export function viewerWorkingOnDay({ rota, date, timeZone, formatTimes }: ViewerWorkingOnDayArguments) {
  const shiftsOfDay = rota.shifts.filter((shift) => localDateOf(new Date(shift.startsAt), timeZone) === date);
  return workingOnDay(
    rota.staff.map((staffMember) => ({
      staffMember,
      shifts: shiftsOfDay
        .filter((shift) => shift.staffMemberId === staffMember.id)
        .map((shift) => ({ shift, times: formatTimes(shift) })),
    })),
  );
}

export type ViewerWorkingPerson = ReturnType<typeof viewerWorkingOnDay>[number];
