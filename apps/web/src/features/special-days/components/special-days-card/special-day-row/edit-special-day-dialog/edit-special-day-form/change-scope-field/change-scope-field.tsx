import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';
import { changeScope, changeScopes, type ChangeScope } from '../change-scope';

type ChangeScopeFieldProps = { scope: ChangeScope; onChange: (scope: ChangeScope) => void };

export function ChangeScopeField({ scope, onChange }: ChangeScopeFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('specialDays.form.change')}</FieldLegend>
      <RadioGroup
        value={scope}
        onValueChange={(value) => onChange(changeScopes.find((option) => option === value) ?? changeScope.everyYear)}
        className="flex flex-col gap-3 sm:flex-row sm:gap-6"
      >
        {changeScopes.map((option) => (
          <Field key={option} orientation="horizontal" className="w-auto">
            <RadioGroupItem id={`${id}-${option}`} value={option} />
            <FieldLabel htmlFor={`${id}-${option}`} className="font-normal">
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
