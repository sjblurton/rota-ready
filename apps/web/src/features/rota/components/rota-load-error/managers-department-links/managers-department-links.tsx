import { Link, useParams } from '@tanstack/react-router';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { useManagersDepartments } from './use-managers-departments/use-managers-departments';

export function ManagersDepartmentLinks({ venueId }: { venueId: string }) {
  const { weekStart } = useParams({ from: '/_authenticated/venues/$venueId/rota/$weekStart' });
  const departments = useManagersDepartments(venueId);
  return departments.map(({ id, name }) => (
    <FullSizeButton key={id} variant="outline" asChild>
      <Link to="/venues/$venueId/rota/$weekStart" params={{ venueId, weekStart }} search={{ department: id }}>
        {name}
      </Link>
    </FullSizeButton>
  ));
}
