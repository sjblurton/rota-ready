import { OPENING_PERIODS_PER_DAY_LIMIT, quarterHourTimes } from '@rota-ready/shared';
import { useId } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

interface OpeningPeriodsForm {
  periods: { opensAt: string; closesAt: string }[];
}

const times = quarterHourTimes();

const timeLabels = {
  opensAt: 'openingHours.edit.opensAt',
  closesAt: 'openingHours.edit.closesAt',
} as const;

export function OpeningPeriodsFields() {
  const { t } = useTranslation();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const periodFields = useFieldArray({ control, name: 'periods' });

  return (
    <>
      {periodFields.fields.map((field, index) => (
        <OpeningPeriodFields key={field.id} index={index} onRemove={() => periodFields.remove(index)} />
      ))}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={periodFields.fields.length >= OPENING_PERIODS_PER_DAY_LIMIT}
        onClick={() => periodFields.append({ opensAt: '', closesAt: '' })}
      >
        {t('openingHours.edit.addPeriod')}
      </Button>
    </>
  );
}

function OpeningPeriodFields({ index, onRemove }: { index: number; onRemove: () => void }) {
  const { t } = useTranslation();
  const number = index + 1;

  return (
    <FieldSet className="gap-3 rounded-md border p-3">
      <FieldLegend variant="label">{t('openingHours.edit.periodLegend', { number })}</FieldLegend>
      <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
        <OpeningTimeField index={index} name="opensAt" />
        <OpeningTimeField index={index} name="closesAt" />
        <Button
          type="button"
          variant="ghost"
          className="mt-6"
          aria-label={t('openingHours.edit.removePeriodLabel', { number })}
          onClick={onRemove}
        >
          {t('openingHours.edit.removePeriod')}
        </Button>
      </div>
    </FieldSet>
  );
}

function OpeningTimeField({ index, name }: { index: number; name: keyof typeof timeLabels }) {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState } = useFormContext<OpeningPeriodsForm>();
  const error = formState.errors.periods?.[index]?.[name];

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t(timeLabels[name])}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register(`periods.${index}.${name}`)}
      >
        <NativeSelectOption value="">{t('openingHours.edit.chooseTime')}</NativeSelectOption>
        {times.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
