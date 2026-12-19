import { formatDate, type ClashingShift } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

type ClashingShiftLinkProps = { venueId: string; shift: ClashingShift };

export function ClashingShiftLink({ venueId, shift }: ClashingShiftLinkProps) {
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
