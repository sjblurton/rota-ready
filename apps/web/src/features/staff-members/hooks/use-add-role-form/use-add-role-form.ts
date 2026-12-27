import { newRoleSchema, ROLE_LIMIT, type Department, type NewRole, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { SyntheticEvent } from 'react';
import { useForm } from 'react-hook-form';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

type UseAddRoleFormArguments = { onAdded: (added: { role: Role; clearName: () => void }) => void };

export function useAddRoleForm(venueId: string, { onAdded }: UseAddRoleFormArguments) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const isFull = roles.length >= ROLE_LIMIT;
  const form = useNewRoleForm(departments);
  const add = useAddRole(venueId, { form });

  function addRole(request: NewRole) {
    add.mutate(request, { onSuccess: (role) => onAdded({ role, clearName: () => form.resetField('name') }) });
  }

  return {
    departments,
    doesPickDepartment: departments.length > 1,
    isFull,
    isAddDisabled: isFull || add.isPending,
    isAdding: add.isPending,
    register: form.register,
    setFocus: form.setFocus,
    nameError: form.formState.errors.name,
    submit: (event: SyntheticEvent<HTMLFormElement>) => void form.handleSubmit(addRole)(event),
  };
}

function useNewRoleForm(departments: Department[]) {
  const [firstDepartment] = departments;
  return useForm({
    resolver: zodResolver(newRoleSchema),
    defaultValues:
      firstDepartment && departments.length > 1 ? { name: '', departmentId: firstDepartment.id } : { name: '' },
  });
}
