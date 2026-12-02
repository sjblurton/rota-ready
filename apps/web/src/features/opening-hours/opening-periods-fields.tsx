import { OPENING_PERIODS_PER_DAY_LIMIT, quarterHourTimes } from '@rota-ready/shared';
import { useId, type ChangeEvent } from 'react';
import { useController, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeOptions } from '@/components/end-time-options';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

interface OpeningPeriodsForm {
  periods: { opensAt: string; closesAt: string }[];
}

const times = quarterHourTimes();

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
      <div className="grid items-start gap-3 sm:grid-cols-[auto_1fr_auto]">
        <OpensAtField index={index} />
        <ClosesAtField index={index} />
        <Button
          type="button"
          variant="ghost"
          className="justify-self-start sm:mt-6"
          aria-label={t('openingHours.edit.removePeriodLabel', { number })}
          onClick={onRemove}
        >
          {t('openingHours.edit.removePeriod')}
        </Button>
      </div>
    </FieldSet>
  );
}

function OpensAtField({ index }: { index: number }) {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, getValues, setValue } = useFormContext<OpeningPeriodsForm>();
  const error = formState.errors.periods?.[index]?.opensAt;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    if (getValues(`periods.${index}.closesAt`) === event.target.value) {
      setValue(`periods.${index}.closesAt`, '');
    }
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('openingHours.edit.opensAt')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register(`periods.${index}.opensAt`, { onChange })}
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

function ClosesAtField({ index }: { index: number }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useWatch({ control, name: `periods.${index}.opensAt` });
  const closesAt = useController({ control, name: `periods.${index}.closesAt` });
  const error = closesAt.fieldState.error;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('openingHours.edit.closesAt')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...closesAt.field}
      >
        <NativeSelectOption value="">{t('openingHours.edit.chooseTime')}</NativeSelectOption>
        <EndTimeOptions startTime={opensAt} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
