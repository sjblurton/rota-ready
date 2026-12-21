import { DEPARTMENT_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { AddDepartmentDialog } from '@/features/departments/components/add-department-dialog/add-department-dialog';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DepartmentPhoneRow } from './department-phone-row/department-phone-row';

export function DepartmentsPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return (
    <div className="flex flex-col gap-4">
      {departments.length > 1 && (
        <ItemGroup aria-label={t('departments.card.title')} className="gap-0 divide-y border-y">
          {departments.map((department) => (
            <DepartmentPhoneRow key={department.id} venueId={venueId} department={department} />
          ))}
        </ItemGroup>
      )}
      {departments.length <= 1 && <p className="text-sm text-muted-foreground">{t('departments.onPhone.single')}</p>}
      {departments.length > 1 && (
        <p className="text-sm text-muted-foreground">
          {t('departments.card.count', { count: departments.length, limit: DEPARTMENT_LIMIT })}
        </p>
      )}
      <AddDepartmentDialog venueId={venueId} />
    </div>
  );
}
