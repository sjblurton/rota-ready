import {
  staffMemberRolesSchema,
  type Role,
  type StaffMember,
  type StaffMemberRoles,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { useSetStaffMemberRoles } from '@/features/staff-members/staff-member-mutations';

interface StaffMemberRolesFormProps {
  venueId: string;
  staffMember: StaffMember;
  onDone: () => void;
}

function activeRoleIds(staffMember: StaffMember, activeRoles: Role[]) {
  return staffMember.roles.map((role) => role.id).filter((roleId) => activeRoles.some(({ id }) => id === roleId));
}

function usualRoleAfterTicking(roleIds: string[], usualRoleId: string) {
  if (roleIds.length === 1) return roleIds[0];
  return roleIds.includes(usualRoleId) ? usualRoleId : '';
}

export function StaffMemberRolesForm({ venueId, staffMember, onDone }: StaffMemberRolesFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const form = useForm<StaffMemberRoles>({
    resolver: zodResolver(staffMemberRolesSchema),
    defaultValues: { roleIds: activeRoleIds(staffMember, roles), usualRoleId: staffMember.usualRole.id },
  });
  const { errors } = form.formState;
  const roleIds = useController({ control: form.control, name: 'roleIds' });
  const usualRoleId = useController({ control: form.control, name: 'usualRoleId' });
  const ticked = roles.filter((role) => roleIds.field.value.includes(role.id));
  const firstCheckbox = useRef<HTMLButtonElement>(null);
  const setRoles = useSetStaffMemberRoles(venueId, staffMember.id, { onSuccess: onDone });

  useEffect(() => firstCheckbox.current?.focus(), []);

  function toggle(roleId: string, checked: boolean) {
    const next = checked
      ? [...roleIds.field.value, roleId]
      : roleIds.field.value.filter((tickedId) => tickedId !== roleId);
    roleIds.field.onChange(next);
    usualRoleId.field.onChange(usualRoleAfterTicking(next, usualRoleId.field.value));
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={form.handleSubmit((chosen) => setRoles.mutate(chosen))}
    >
      <FieldSet className="gap-3" data-invalid={!!errors.roleIds}>
        <FieldLegend variant="label">{t('staff.roles.legend')}</FieldLegend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {roles.map((role, index) => (
            <Field key={role.id} orientation="horizontal">
              <Checkbox
                id={`${id}-${role.id}`}
                ref={index === 0 ? firstCheckbox : undefined}
                checked={roleIds.field.value.includes(role.id)}
                aria-invalid={!!errors.roleIds}
                aria-describedby={`${id}-roles-error`}
                onCheckedChange={(checked) => toggle(role.id, checked === true)}
              />
              <FieldLabel htmlFor={`${id}-${role.id}`} className="font-normal">
                {role.name}
              </FieldLabel>
            </Field>
          ))}
        </div>
        <FieldError id={`${id}-roles-error`} errors={[errors.roleIds]} />
      </FieldSet>
      <Field data-invalid={!!errors.usualRoleId} className="sm:max-w-xs">
        <FieldLabel htmlFor={`${id}-usual`}>{t('staff.roles.usualRole')}</FieldLabel>
        <NativeSelect
          id={`${id}-usual`}
          className="w-full"
          aria-invalid={!!errors.usualRoleId}
          aria-describedby={`${id}-usual-error`}
          name={usualRoleId.field.name}
          value={usualRoleId.field.value}
          onChange={usualRoleId.field.onChange}
          onBlur={usualRoleId.field.onBlur}
        >
          <NativeSelectOption value="">{t('staff.roles.chooseUsualRole')}</NativeSelectOption>
          {ticked.map((role) => (
            <NativeSelectOption key={role.id} value={role.id}>
              {role.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-usual-error`} errors={[errors.usualRoleId]} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={setRoles.isPending}>
          {t('staff.roles.submit')}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('staff.sections.cancel')}
        </Button>
      </div>
    </form>
  );
}
