import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@/shadcn/components/ui/field';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface NoRoleHereDescriptionProps {
  id: string;
  rotaRef: RotaRef;
  staffMemberName: string;
  canChooseOne: boolean;
}

export function NoRoleHereDescription({ id, rotaRef, staffMemberName, canChooseOne }: NoRoleHereDescriptionProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const isManager = useIsManagerOf(rotaRef.venueId);
  const department = departments.find(({ id: candidateId }) => candidateId === rotaRef.departmentId);
  const noRole =
    department && departments.length > 1
      ? t('rota.shift.noRoleInDepartment', { name: staffMemberName, department: department.name })
      : t('rota.shift.noRoleHere', { name: staffMemberName });

  const roleToChooseKey = isManager ? 'rota.shift.chooseRoleToGiveAsManager' : 'rota.shift.chooseRoleToGive';
  const roleToAddKey = isManager ? 'rota.shift.askOwnerForRole' : 'rota.shift.addRoleToGive';

  return (
    <FieldDescription id={id}>
      {noRole} {canChooseOne ? t(roleToChooseKey) : t(roleToAddKey)}
    </FieldDescription>
  );
}
