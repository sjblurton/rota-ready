import type { BankHoliday, SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';

export function RepeatEveryYearField({ bankHoliday }: { bankHoliday: BankHoliday | null }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<SpecialDayForm>();
  const repeats = useController({ control, name: 'repeatsEveryYear' });
  const date = useWatch({ control, name: 'date' });
  const followed = bankHoliday?.date === date ? bankHoliday : null;

  function onCheckedChange(checked: boolean | 'indeterminate') {
    repeats.field.onChange(checked === true);
  }

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={repeats.field.value} onCheckedChange={onCheckedChange} />
      <FieldLabel htmlFor={id} className="font-normal">
        {followed
          ? t('specialDays.form.repeatsOnBankHoliday', { title: followed.title })
          : t('specialDays.form.repeatsEveryYear')}
      </FieldLabel>
    </Field>
  );
}
