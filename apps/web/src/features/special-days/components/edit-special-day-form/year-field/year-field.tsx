import { formatYear, yearlyDatesFrom, type SpecialDay, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

const YEARS_TO_CHOOSE_FROM = 5;

export function YearField({ specialDay }: { specialDay: SpecialDay }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const isPhone = usePhoneLayout();
  const date = useController({ control, name: 'date' });
  const yearlyDates =
    specialDay.followsBankHoliday?.dates.slice(0, YEARS_TO_CHOOSE_FROM) ??
    yearlyDatesFrom({ localDate: specialDay.date, fromDate: specialDay.date, count: YEARS_TO_CHOOSE_FROM });

  return (
    <Field data-invalid={!!errors.date}>
      <FieldLabel htmlFor={`${id}-year`}>{t('specialDays.form.year')}</FieldLabel>
      <NativeSelect
        id={`${id}-year`}
        look={isPhone ? 'full-tall' : 'full'}
        aria-invalid={!!errors.date}
        aria-describedby={`${id}-year-error`}
        {...date.field}
      >
        {yearlyDates.map((yearlyDate) => (
          <NativeSelectOption key={yearlyDate} value={yearlyDate}>
            {formatYear(yearlyDate)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-year-error`} errors={[errors.date]} />
    </Field>
  );
}
