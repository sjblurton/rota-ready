import type { StaffMemberRole } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldError as FieldErrorDetails } from 'react-hook-form';
import { FieldError } from '@/components/field-error/field-error';
import { NativeSelect } from '@/components/native-select/native-select';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

interface UsualRoleFieldProps {
  tickedRoles: StaffMemberRole[];
  usualRoleId: string;
  onChoose: (roleId: string) => void;
  error?: FieldErrorDetails | undefined;
  offersNoChoice?: boolean;
}

export function UsualRoleField({
  tickedRoles,
  usualRoleId,
  onChoose,
  error,
  offersNoChoice = false,
}: UsualRoleFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <Field data-invalid={!!error} className="sm:max-w-xs">
      <FieldLabel htmlFor={id}>{t('staff.roles.usualRole')}</FieldLabel>
      <NativeSelect
        id={id}
        look="full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        value={usualRoleId}
        onChange={(event) => onChoose(event.target.value)}
      >
        {offersNoChoice && <NativeSelectOption value="">{t('staff.roles.chooseUsualRole')}</NativeSelectOption>}
        {tickedRoles.map((role) => (
          <NativeSelectOption key={role.id} value={role.id}>
            {role.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
