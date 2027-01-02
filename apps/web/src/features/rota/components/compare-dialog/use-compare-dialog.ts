import { useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { canEditDepartment } from '@/features/departments/utils/can-edit-department/can-edit-department';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function useCompareDialog(rotaRef: RotaRef) {
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const canEdit = canEditDepartment(departments, rotaRef.departmentId);

  return { isPhone, isOffered: !isManager || canEdit };
}
