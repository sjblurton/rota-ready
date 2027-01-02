import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';

export function useArchiveHint({ venueId, departmentId }: DepartmentRef) {
  const { t } = useTranslation();
  const { data: managers } = useQuery({ ...managersQuery(venueId), enabled: false });
  const isKnownThatNoManagerHasAccess = managers?.every(({ access }) =>
    access.every((each) => each.departmentId !== departmentId),
  );
  const hint = t('departments.archive.hint');
  return isKnownThatNoManagerHasAccess ? hint : `${hint} ${t('departments.archive.managersHint')}`;
}
