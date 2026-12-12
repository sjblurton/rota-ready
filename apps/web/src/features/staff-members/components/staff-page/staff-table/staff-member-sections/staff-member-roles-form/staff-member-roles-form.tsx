import { staffMemberRolesSchema, type Role, type StaffMember, type StaffMemberRoles } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { useSetStaffMemberRoles } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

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

function useRoleChoice(venueId: string, staffMember: StaffMember) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const form = useForm<StaffMemberRoles>({
    resolver: zodResolver(staffMemberRolesSchema),
    defaultValues: { roleIds: activeRoleIds(staffMember, roles), usualRoleId: staffMember.usualRole.id },
  });
  const roleIds = useController({ control: form.control, name: 'roleIds' });
  const usualRole = useController({ control: form.control, name: 'usualRoleId' });

  function isTicked(roleId: string) {
    return roleIds.field.value.includes(roleId);
  }

  function tick(roleId: string, checked: boolean) {
    const next = checked
      ? [...roleIds.field.value, roleId]
      : roleIds.field.value.filter((tickedId) => tickedId !== roleId);
    roleIds.field.onChange(next);
    usualRole.field.onChange(usualRoleAfterTicking(next, usualRole.field.value));
  }

  return {
    form,
    roles,
    ticked: roles.filter((role) => isTicked(role.id)),
    isTicked,
    tick,
    roleIdsRef: roleIds.field.ref,
    usualRole: usualRole.field,
  };
}

export function StaffMemberRolesForm({ venueId, staffMember, onDone }: StaffMemberRolesFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { form, roles, ticked, isTicked, tick, roleIdsRef, usualRole } = useRoleChoice(venueId, staffMember);
  const { errors } = form.formState;
  const setRoles = useSetStaffMemberRoles(venueId, staffMember.id, { onSuccess: onDone });

  useFocusOnMount(form.setFocus, 'roleIds');

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit((chosen) => setRoles.mutate(chosen))(event)}
    >
      <FieldSet className="gap-3" data-invalid={!!errors.roleIds}>
        <FieldLegend variant="label">{t('staff.roles.legend')}</FieldLegend>
        <FieldDescription id={`${id}-roles-cover`}>{t('staff.roles.cover')}</FieldDescription>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {roles.map((role, index) => (
            <Field key={role.id} orientation="horizontal">
              <Checkbox
                id={`${id}-${role.id}`}
                ref={index === 0 ? roleIdsRef : undefined}
                checked={isTicked(role.id)}
                aria-invalid={!!errors.roleIds}
                aria-describedby={`${id}-roles-cover ${id}-roles-error`}
                onCheckedChange={(checked) => tick(role.id, checked === true)}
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
          name={usualRole.name}
          value={usualRole.value}
          onChange={usualRole.onChange}
          onBlur={usualRole.onBlur}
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
