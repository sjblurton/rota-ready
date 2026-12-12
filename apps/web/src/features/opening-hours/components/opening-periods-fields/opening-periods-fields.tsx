import { endTimeOptions, OPENING_PERIODS_PER_DAY_LIMIT, quarterHourTimes } from '@rota-ready/shared';
import { TriangleAlertIcon } from 'lucide-react';
import { useId, type ChangeEvent } from 'react';
import { useController, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeOptions, lengthLabel } from '@/components/end-time-options/end-time-options';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';

interface OpeningPeriod {
  opensAt: string;
  closesAt: string;
}

interface OpeningPeriodsForm {
  periods: OpeningPeriod[];
  departments: { periods: OpeningPeriod[] }[];
}

type PeriodsName = 'periods' | `departments.${number}.periods`;

const times = quarterHourTimes();
const LONG_PERIOD_MINUTES = 16 * 60;

export function OpeningPeriodsFields({ name = 'periods' }: { name?: PeriodsName }) {
  const { t } = useTranslation();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const periodFields = useFieldArray({ control, name });

  return (
    <>
      {periodFields.fields.map((field, index) => (
        <OpeningPeriodFields
          key={field.id}
          name={name}
          index={index}
          onRemove={() => periodFields.remove(index)}
        />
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

interface PeriodFieldProps {
  name: PeriodsName;
  index: number;
}

function OpeningPeriodFields({ name, index, onRemove }: PeriodFieldProps & { onRemove: () => void }) {
  const { t } = useTranslation();
  const number = index + 1;

  return (
    <FieldSet className="gap-3 rounded-md border p-3">
      <FieldLegend variant="label">{t('openingHours.edit.periodLegend', { number })}</FieldLegend>
      <div className="grid items-start gap-3 sm:grid-cols-[auto_1fr_auto]">
        <OpensAtField name={name} index={index} />
        <ClosesAtField name={name} index={index} />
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
      <LongPeriodWarning name={name} index={index} />
    </FieldSet>
  );
}

function OpensAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, getFieldState, getValues, setValue } = useFormContext<OpeningPeriodsForm>();
  const { error } = getFieldState(`${name}.${index}.opensAt`, formState);

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    if (getValues(`${name}.${index}.closesAt`) === event.target.value) {
      setValue(`${name}.${index}.closesAt`, '');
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
        {...register(`${name}.${index}.opensAt`, { onChange })}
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

function ClosesAtField({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useWatch({ control, name: `${name}.${index}.opensAt` });
  const closesAt = useController({ control, name: `${name}.${index}.closesAt` });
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

function LongPeriodWarning({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const [opensAt, closesAt] = useWatch({
    control,
    name: [`${name}.${index}.opensAt`, `${name}.${index}.closesAt`],
  });
  const close = endTimeOptions(opensAt).find((option) => option.time === closesAt);
  if (!close?.lengthMinutes || close.lengthMinutes <= LONG_PERIOD_MINUTES) return null;

  const values = { length: lengthLabel(t, close.lengthMinutes), time: close.time };

  return (
    <Alert role="status">
      <TriangleAlertIcon />
      <AlertDescription>
        {close.nextDay
          ? t('openingHours.edit.longPeriod.nextDay', values)
          : t('openingHours.edit.longPeriod.sameDay', values)}
      </AlertDescription>
    </Alert>
  );
}
