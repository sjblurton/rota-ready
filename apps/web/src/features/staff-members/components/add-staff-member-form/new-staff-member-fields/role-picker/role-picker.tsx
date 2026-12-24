import type { StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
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
import { cn } from '@/shadcn/lib/utils';
import { useRolePicker } from './use-role-picker';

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
  const {
    open,
    setOpen,
    search,
    setSearch,
    chosen,
    typed,
    matching,
    canAdd,
    departments,
    roleMutation,
    nameOf,
    choose,
  } = useRolePicker({ venueId, roleId, onChange, staffMember, currentRole, departmentInView, onlyDepartment });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="h-auto min-h-8 w-full justify-between py-1 text-left font-normal whitespace-normal"
        >
          <span className={cn('min-w-0 wrap-anywhere', !chosen && 'text-muted-foreground')}>
            {chosen ? nameOf(chosen) : t('staff.rolePicker.placeholder')}
          </span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent id={`${id}-options`} className="w-(--radix-popover-trigger-width) p-0" align="start">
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
              {canAdd && onlyDepartment && (
                <CommandItem
                  value={`add ${typed} to ${onlyDepartment}`}
                  disabled={roleMutation.isPending}
                  onSelect={() => roleMutation.mutate({ name: typed, departmentId: onlyDepartment })}
                >
                  <Plus aria-hidden="true" />
                  {departments.length > 1
                    ? t('staff.rolePicker.addToDepartment', {
                        name: typed,
                        department: departments.find(({ id }) => id === onlyDepartment)?.name,
                      })
                    : t('staff.rolePicker.add', { name: typed })}
                </CommandItem>
              )}
              {canAdd &&
                !onlyDepartment &&
                departments.length > 1 &&
                departments.map((department) => (
                  <CommandItem
                    key={department.id}
                    value={`add ${typed} to ${department.id}`}
                    disabled={roleMutation.isPending}
                    onSelect={() => roleMutation.mutate({ name: typed, departmentId: department.id })}
                  >
                    <Plus aria-hidden="true" />
                    {t('staff.rolePicker.addToDepartment', { name: typed, department: department.name })}
                  </CommandItem>
                ))}
              {canAdd && !onlyDepartment && departments.length <= 1 && (
                <CommandItem
                  value={`add ${typed}`}
                  disabled={roleMutation.isPending}
                  onSelect={() => roleMutation.mutate({ name: typed })}
                >
                  <Plus aria-hidden="true" />
                  {t('staff.rolePicker.add', { name: typed })}
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
