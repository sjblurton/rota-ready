import {
  OPENING_PERIODS_PER_DAY_LIMIT,
  openingHoursFormSchema,
  quarterHourTimes,
  WEEKDAYS,
  type OpeningHoursRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { FormProvider, useController, useFieldArray, useForm, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useSetOpeningHours } from '@/features/opening-hours/opening-hours-mutations';
import { useOpeningDay } from '@/features/opening-hours/opening-hours-queries';

type OpeningHoursForm = z.input<ReturnType<typeof openingHoursFormSchema>>;

const times = quarterHourTimes();

interface EditOpeningHoursDialogProps {
  venueId: string;
  weekday: Weekday;
}

export function EditOpeningHoursDialog({ venueId, weekday }: EditOpeningHoursDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('openingHours.edit.label', { weekday: weekdayName })}
        >
          {t('openingHours.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('openingHours.edit.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('openingHours.edit.description')}</DialogDescription>
        </DialogHeader>
        <EditOpeningHoursForm venueId={venueId} weekday={weekday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditOpeningHoursForm({
  venueId,
  weekday,
  onDone,
}: EditOpeningHoursDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(venueId, weekday);
  const form = useForm<OpeningHoursForm, unknown, OpeningHoursRequest>({
    resolver: zodResolver(openingHoursFormSchema(weekday)),
    defaultValues: { periods, copyTo: [] },
  });
  const periodFields = useFieldArray({ control: form.control, name: 'periods' });
  const save = useSetOpeningHours(venueId, { onSuccess: onDone });

  function onSubmit(request: OpeningHoursRequest) {
    save.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          {periodFields.fields.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('openingHours.closedEveryWeek')}</p>
          )}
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
        </div>
        <CopyToOtherDays weekday={weekday} />
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t('openingHours.edit.cancel')}
            </Button>
          </DialogClose>
          <Button type="submit" disabled={save.isPending}>
            {t('openingHours.edit.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

const timeLabels = {
  opensAt: 'openingHours.edit.opensAt',
  closesAt: 'openingHours.edit.closesAt',
} as const;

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
  const { register, formState } = useFormContext<OpeningHoursForm>();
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

function CopyToOtherDays({ weekday }: { weekday: Weekday }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<OpeningHoursForm>();
  const copyTo = useController({ control, name: 'copyTo' });
  const chosen = copyTo.field.value;

  function toggle(other: Weekday, checked: boolean) {
    copyTo.field.onChange(checked ? [...chosen, other] : chosen.filter((day) => day !== other));
  }

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('openingHours.edit.copyTo')}</FieldLegend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WEEKDAYS.filter((other) => other !== weekday).map((other) => (
          <Field key={other} orientation="horizontal">
            <Checkbox
              id={`${id}-${other}`}
              checked={chosen.includes(other)}
              onCheckedChange={(checked) => toggle(other, checked === true)}
            />
            <FieldLabel htmlFor={`${id}-${other}`} className="font-normal">
              {t(`openingHours.weekday.${other}`)}
            </FieldLabel>
          </Field>
        ))}
      </div>
    </FieldSet>
  );
}
