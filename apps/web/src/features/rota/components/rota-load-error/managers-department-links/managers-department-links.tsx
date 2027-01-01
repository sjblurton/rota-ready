import { memberRole } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function ManagersDepartmentLinks({ venueId }: { venueId: string }) {
  const { weekStart } = useParams({ from: '/_authenticated/venues/$venueId/rota/$weekStart' });
  const { data: venue } = useQuery(venueQuery(venueId));
  const { data: departments = [] } = useQuery(departmentsQuery(venueId));
  if (venue?.memberRole !== memberRole.manager) {
    return null;
  }
  return departments.map(({ id, name }) => (
    <FullSizeButton key={id} variant="outline" asChild>
      <Link to="/venues/$venueId/rota/$weekStart" params={{ venueId, weekStart }} search={{ department: id }}>
        {name}
      </Link>
    </FullSizeButton>
  ));
}
