import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';
import { changeScope, changeScopes, type ChangeScope } from '../change-scope';

type ChangeScopeFieldProps = { scope: ChangeScope; onChange: (scope: ChangeScope) => void };

export function ChangeScopeField({ scope, onChange }: ChangeScopeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const isPhone = usePhoneLayout();
  const tick = isPhone ? phoneTick : { row: 'normal' as const, control: '', label: 'plain' as const };

  return (
    <FieldSet gap={isPhone ? 'tight' : 'small'}>
      <FieldLegend variant="label" look={isPhone ? 'strong' : 'medium'}>
        {t('specialDays.form.change')}
      </FieldLegend>
      <RadioGroup
        value={scope}
        onValueChange={(value) => onChange(changeScopes.find((option) => option === value) ?? changeScope.everyYear)}
        className={isPhone ? 'flex flex-col gap-0' : 'flex flex-col gap-3 sm:flex-row sm:gap-6'}
      >
        {changeScopes.map((option) => (
          <Field key={option} orientation="horizontal" width="hug" row={tick.row}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} look={tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
