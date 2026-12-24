import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';
import { changeScope, changeScopes, type ChangeScope } from '../change-scope';

type ChangeScopeFieldProps = { scope: ChangeScope; onChange: (scope: ChangeScope) => void };

export function ChangeScopeField({ scope, onChange }: ChangeScopeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const isPhone = usePhoneLayout();
  const tick = isPhone ? phoneTick : { field: '', control: '', label: 'font-normal' };

  return (
    <FieldSet className={isPhone ? 'gap-1' : 'gap-3'}>
      <FieldLegend variant="label" className={isPhone ? 'font-semibold data-[variant=label]:text-base' : ''}>
        {t('specialDays.form.change')}
      </FieldLegend>
      <RadioGroup
        value={scope}
        onValueChange={(value) => onChange(changeScopes.find((option) => option === value) ?? changeScope.everyYear)}
        className={isPhone ? 'flex flex-col gap-0' : 'flex flex-col gap-3 sm:flex-row sm:gap-6'}
      >
        {changeScopes.map((option) => (
          <Field key={option} orientation="horizontal" className={`w-auto ${tick.field}`}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} className={tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
