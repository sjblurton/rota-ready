import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { radioQuestionLooks } from '@/features/special-days/utils/radio-question-looks/radio-question-looks';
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
  const looks = isPhone ? radioQuestionLooks.phone : radioQuestionLooks.computer;

  return (
    <FieldSet gap={looks.gap}>
      <FieldLegend variant="label" look={looks.legend}>
        {t('specialDays.form.change')}
      </FieldLegend>
      <RadioGroup
        value={scope}
        onValueChange={(value) => onChange(changeScopes.find((option) => option === value) ?? changeScope.everyYear)}
        className={looks.options}
      >
        {changeScopes.map((option) => (
          <Field key={option} orientation="horizontal" width="hug" row={looks.tick.row}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={looks.tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} look={looks.tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
