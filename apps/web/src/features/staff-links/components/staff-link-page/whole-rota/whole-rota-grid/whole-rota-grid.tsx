import type { StaffLinkRota } from '@rota-ready/shared';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { useWholeRotaRows } from './use-whole-rota-rows/use-whole-rota-rows';
import { WholeRotaBadges } from './whole-rota-badges/whole-rota-badges';
import { WholeRotaDayShifts } from './whole-rota-day-shifts/whole-rota-day-shifts';

interface WholeRotaGridProps {
  rota: StaffLinkRota;
  days: RotaDay[];
  timeZone: string;
  ownId: string;
}

export function WholeRotaGrid({ rota, days, timeZone, ownId }: WholeRotaGridProps) {
  const people = useWholeRotaRows({ rota, timeZone, ownId });

  const rows = people.map(({ person, isOwn, shifts, otherRolesNote }): PhoneGridRow => ({
    staffMember: person,
    isOwn,
    isRemoved: false,
    hours: null,
    badges: <WholeRotaBadges role={person.role} isOwn={isOwn} />,
    footnote: otherRolesNote,
    cell: (day) => ({
      tint: tintOf(day),
      content: (
        <WholeRotaDayShifts
          shifts={shifts.filter((shift) => shift.date === day.date)}
          timeZone={timeZone}
          isOwn={isOwn}
        />
      ),
    }),
  }));

  return <PhoneGridTable days={days} rows={rows} />;
}
