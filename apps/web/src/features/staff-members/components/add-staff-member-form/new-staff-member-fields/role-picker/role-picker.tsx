import { roleNameKey, ROLE_NAME_MAX_LENGTH, type StaffMember, type StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/shadcn/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { cn } from '@/shadcn/lib/utils';

interface RolePickerProps {
  venueId: string;
  id: string;
  roleId: string;
  onChange: (roleId: string) => void;
  invalid: boolean;
  describedBy: string;
  staffMember?: Pick<StaffMember, 'usualRole' | 'roles'>;
  currentRole?: StaffMemberRole;
  departmentInView?: string;
  onlyDepartment?: string;
}

export function RolePicker({
  venueId,
  id,
  roleId,
  onChange,
  invalid,
  describedBy,
  staffMember,
  currentRole,
  departmentInView,
  onlyDepartment,
}: RolePickerProps) {
  const { t } = useTranslation();
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const activeRoles = onlyDepartment
    ? venueRoles.filter(({ departmentId }) => departmentId === onlyDepartment)
    : venueRoles;
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const roles: StaffMemberRole[] =
    currentRole && !activeRoles.some((role) => role.id === currentRole.id)
      ? [...activeRoles, currentRole]
      : activeRoles;
  const usualRole = staffMember?.usualRole;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chosen = roles.find((role) => role.id === roleId) ?? (roleId ? undefined : usualRole);
  const typed = search.trim();
  const typedKey = roleNameKey(typed);
  const matching = roles
    .filter((role) => roleNameKey(role.name).includes(typedKey))
    .sort((a, b) => listOrder(a) - listOrder(b));
  const canAdd =
    typed.length > 0 &&
    typed.length <= ROLE_NAME_MAX_LENGTH &&
    ![...roles, ...venueRoles].some((role) => roleNameKey(role.name) === typedKey);

  function listOrder(role: StaffMemberRole) {
    const afterDepartmentInView = isInDepartmentInView(role) ? 0 : 3;
    if (role.id === usualRole?.id) return afterDepartmentInView;
    return afterDepartmentInView + (staffMember?.roles.some(({ id }) => id === role.id) ? 1 : 2);
  }

  function isInDepartmentInView(role: StaffMemberRole) {
    return (
      departmentInView === undefined ||
      activeRoles.some(({ id, departmentId }) => id === role.id && departmentId === departmentInView)
    );
  }

  function nameOf(role: StaffMemberRole) {
    return role.id === usualRole?.id ? t('staff.rolePicker.usual', { name: role.name }) : role.name;
  }

  function choose(chosenId: string) {
    onChange(chosenId);
    setSearch('');
    setOpen(false);
  }

  const addRole = useAddRole(venueId, { onSuccess: (role) => choose(role.id) });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="w-full justify-between font-normal"
        >
          <span className={cn(!chosen && 'text-muted-foreground')}>
            {chosen ? nameOf(chosen) : t('staff.rolePicker.placeholder')}
          </span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t('staff.rolePicker.search')}
            aria-label={t('staff.rolePicker.search')}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>{t('staff.rolePicker.empty')}</CommandEmpty>
            <CommandGroup>
              {matching.map((role) => (
                <CommandItem key={role.id} value={role.id} onSelect={() => choose(role.id)}>
                  <Check aria-hidden="true" className={cn(role.id === chosen?.id ? 'opacity-100' : 'opacity-0')} />
                  {nameOf(role)}
                </CommandItem>
              ))}
              {canAdd &&
                (onlyDepartment ? (
                  <CommandItem
                    value={`add ${typed} to ${onlyDepartment}`}
                    disabled={addRole.isPending}
                    onSelect={() => addRole.mutate({ name: typed, departmentId: onlyDepartment })}
                  >
                    <Plus aria-hidden="true" />
                    {departments.length > 1
                      ? t('staff.rolePicker.addToDepartment', {
                          name: typed,
                          department: departments.find(({ id }) => id === onlyDepartment)?.name,
                        })
                      : t('staff.rolePicker.add', { name: typed })}
                  </CommandItem>
                ) : departments.length > 1 ? (
                  departments.map((department) => (
                    <CommandItem
                      key={department.id}
                      value={`add ${typed} to ${department.id}`}
                      disabled={addRole.isPending}
                      onSelect={() => addRole.mutate({ name: typed, departmentId: department.id })}
                    >
                      <Plus aria-hidden="true" />
                      {t('staff.rolePicker.addToDepartment', { name: typed, department: department.name })}
                    </CommandItem>
                  ))
                ) : (
                  <CommandItem
                    value={`add ${typed}`}
                    disabled={addRole.isPending}
                    onSelect={() => addRole.mutate({ name: typed })}
                  >
                    <Plus aria-hidden="true" />
                    {t('staff.rolePicker.add', { name: typed })}
                  </CommandItem>
                ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
