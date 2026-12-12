import { formatDate, type ClashingShift } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

interface UnavailableClashListProps {
  venueId: string;
  staffMemberName: string;
  clashingShifts: ClashingShift[] | undefined;
}

export function UnavailableClashList({ venueId, staffMemberName, clashingShifts = [] }: UnavailableClashListProps) {
  const { t } = useTranslation();

  return (
    <div role="status">
      {clashingShifts.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground">
          <div className="flex items-start gap-2 font-medium">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t('unavailableClash.heading', { name: staffMemberName, count: clashingShifts.length })}
          </div>
          <ul className="flex flex-col gap-1 pl-6">
            {clashingShifts.map((shift) => (
              <ClashingShiftLink key={shift.id} venueId={venueId} shift={shift} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ClashingShiftLink({ venueId, shift }: { venueId: string; shift: ClashingShift }) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { times } = useShiftTimesFormat(venue.timeZone);
  const when = t('unavailableClash.shift', {
    date: formatDate(new Date(shift.startsAt), { timeZone: venue.timeZone }),
    times: times(shift),
  });
  const department = departments.length > 1 ? departments.find(({ id }) => id === shift.departmentId) : undefined;

  return (
    <li>
      <Link
        to="/venues/$venueId/rota/$weekStart"
        params={{ venueId, weekStart: shift.weekStart }}
        search={{ department: shift.departmentId }}
        className="underline underline-offset-4 hover:no-underline"
      >
        {department ? t('unavailableClash.shiftInDepartment', { shift: when, department: department.name }) : when}
      </Link>
    </li>
  );
}
