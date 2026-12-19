import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { ManagerRow } from './manager-row/manager-row';

export function ManagerList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: managers } = useSuspenseQuery(managersQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  if (managers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('managers.list.empty')}</p>;
  }

  return (
    <ul aria-label={t('managers.card.title')} className="divide-y rounded-md border">
      {managers.map((manager) => (
        <li key={manager.id} className="px-3 py-3">
          <ManagerRow venueId={venueId} manager={manager} departments={departments} />
        </li>
      ))}
    </ul>
  );
}
