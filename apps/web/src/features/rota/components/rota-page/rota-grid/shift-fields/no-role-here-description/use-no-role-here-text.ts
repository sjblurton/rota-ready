import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

type UseNoRoleHereTextArguments = { rotaRef: RotaRef; staffMemberName: string };

function useNoRoleSentence({ rotaRef, staffMemberName }: UseNoRoleHereTextArguments) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const department = departments.find(({ id }) => id === rotaRef.departmentId);
  return department && departments.length > 1
    ? t('rota.shift.noRoleInDepartment', { name: staffMemberName, department: department.name })
    : t('rota.shift.noRoleHere', { name: staffMemberName });
}

export function useNoRoleHereText({ rotaRef, staffMemberName }: UseNoRoleHereTextArguments) {
  const { t } = useTranslation();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const noRole = useNoRoleSentence({ rotaRef, staffMemberName });

  return {
    noRole,
    roleToChoose: t(isManager ? 'rota.shift.chooseRoleToGiveAsManager' : 'rota.shift.chooseRoleToGive'),
    roleToAdd: t(isManager ? 'rota.shift.askOwnerForRole' : 'rota.shift.addRoleToGive'),
  };
}
