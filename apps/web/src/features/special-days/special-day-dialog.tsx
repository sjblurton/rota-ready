import {
  formatYear,
  specialDayFormSchema,
  specialDayHours,
  specialDayHoursSchema,
  type SpecialDay,
  type SpecialDayForm,
  type SpecialDayRequest,
  yearlyDatesFrom,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { Controller, FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/date-picker';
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
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import { shownDateOf } from '@/features/special-days/special-day-shown-date';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/special-day-mutations';

const blankPeriod = { opensAt: '', closesAt: '' };
const YEARS_TO_CHOOSE_FROM = 5;

const changeScope = { everyYear: 'everyYear', oneYear: 'oneYear' } as const;
type ChangeScope = (typeof changeScope)[keyof typeof changeScope];
const changeScopes = Object.values(changeScope);

const repetition = { oneOff: 'oneOff', repeating: 'repeating' } as const;

function specialDayFormValues(specialDay?: SpecialDay): SpecialDayForm {
  if (!specialDay) {
    return { date: '', note: '', repeatsEveryYear: false, hours: specialDayHours.closed, periods: [blankPeriod] };
  }
  const { date, note, periods, repeatsEveryYear } = specialDay;
  const details = { date, note: note ?? '', repeatsEveryYear };
  return periods.length > 0
    ? { ...details, hours: specialDayHours.open, periods }
    : { ...details, hours: specialDayHours.closed, periods: [blankPeriod] };
}

function useSpecialDayForm(specialDay?: SpecialDay) {
  return useForm<SpecialDayForm, unknown, SpecialDayRequest>({
    resolver: zodResolver(specialDayFormSchema),
    defaultValues: specialDayFormValues(specialDay),
  });
}

export function AddSpecialDayDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="self-start">
          {t('specialDays.add')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('specialDays.form.addTitle')}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <AddSpecialDayForm venueId={venueId} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddSpecialDayForm({ venueId, onDone }: { venueId: string; onDone: () => void }) {
  const form = useSpecialDayForm();
  const add = useAddSpecialDay(venueId, { form, onSuccess: onDone });

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit((request) => add.mutate(request))}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField />
          <NoteField />
        </div>
        <SpecialDayHoursFields />
        <RepeatEveryYearField />
        <DialogFooter>
          <CancelButton />
          <SaveButton saving={add.isPending} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

interface EditSpecialDayDialogProps {
  venueId: string;
  specialDay: SpecialDay;
}

export function EditSpecialDayDialog({ venueId, specialDay }: EditSpecialDayDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const date = shownDateOf(specialDay);
  const repeats = specialDay.repeatsEveryYear ? repetition.repeating : repetition.oneOff;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t(`specialDays.edit.label.${repeats}`, { date })}>
          {t('specialDays.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(`specialDays.form.editTitle.${repeats}`, { date })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditSpecialDayForm({ venueId, specialDay, onDone }: EditSpecialDayDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const form = useSpecialDayForm(specialDay);
  const [scope, setScope] = useState<ChangeScope>(changeScope.everyYear);
  const edit = useEditSpecialDay(venueId, specialDay.id, { form, onSuccess: onDone });
  const addOneYear = useAddSpecialDay(venueId, { form, onSuccess: onDone });
  const remove = useRemoveSpecialDay(venueId, specialDay.id, { onSuccess: onDone });
  const saving = edit.isPending || addOneYear.isPending || remove.isPending;
  const oneYearOnly = scope === changeScope.oneYear;

  function chooseScope(nextScope: ChangeScope) {
    setScope(nextScope);
    form.clearErrors('date');
    form.setValue('date', specialDay.date);
    form.setValue('repeatsEveryYear', nextScope === changeScope.everyYear);
  }

  function save(request: SpecialDayRequest) {
    if (oneYearOnly) addOneYear.mutate(request);
    else edit.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(save)}>
        {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {oneYearOnly ? <YearField repeatingDate={specialDay.date} /> : <DateField />}
          <NoteField />
        </div>
        <SpecialDayHoursFields />
        {!oneYearOnly && <RepeatEveryYearField />}
        <DialogFooter>
          {!oneYearOnly && (
            <Button
              type="button"
              variant="destructive"
              className="sm:mr-auto"
              disabled={saving}
              onClick={() => remove.mutate()}
            >
              {t('specialDays.form.remove')}
            </Button>
          )}
          <CancelButton />
          <SaveButton saving={saving} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

function ChangeScopeField({ scope, onChange }: { scope: ChangeScope; onChange: (scope: ChangeScope) => void }) {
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

function RepeatEveryYearField() {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<SpecialDayForm>();
  const repeats = useController({ control, name: 'repeatsEveryYear' });

  function onCheckedChange(checked: boolean | 'indeterminate') {
    repeats.field.onChange(checked === true);
  }

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={repeats.field.value} onCheckedChange={onCheckedChange} />
      <FieldLabel htmlFor={id} className="font-normal">
        {t('specialDays.form.repeatsEveryYear')}
      </FieldLabel>
    </Field>
  );
}

function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose asChild>
      <Button type="button" variant="outline">
        {t('specialDays.form.cancel')}
      </Button>
    </DialogClose>
  );
}

function SaveButton({ saving }: { saving: boolean }) {
  const { t } = useTranslation();

  return (
    <Button type="submit" disabled={saving}>
      {t('specialDays.form.submit')}
    </Button>
  );
}

function NoteField() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;

  return (
    <Field data-invalid={!!errors.note}>
      <FieldLabel htmlFor={`${id}-note`}>{t('specialDays.form.note')}</FieldLabel>
      <Input
        id={`${id}-note`}
        placeholder={t('specialDays.form.notePlaceholder')}
        aria-invalid={!!errors.note}
        aria-describedby={`${id}-note-error`}
        {...register('note')}
      />
      <FieldError id={`${id}-note-error`} errors={[errors.note]} />
    </Field>
  );
}

function DateField() {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;

  return (
    <Field data-invalid={!!errors.date}>
      <FieldLabel id={`${id}-date-label`} htmlFor={`${id}-date`}>
        {t('specialDays.form.date')}
      </FieldLabel>
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <DatePicker
            id={`${id}-date`}
            labelId={`${id}-date-label`}
            ref={field.ref}
            value={field.value}
            invalid={!!errors.date}
            describedBy={`${id}-date-error`}
            onChange={field.onChange}
          />
        )}
      />
      <FieldError id={`${id}-date-error`} errors={[errors.date]} />
    </Field>
  );
}

function YearField({ repeatingDate }: { repeatingDate: string }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const date = useController({ control, name: 'date' });
  const yearlyDates = yearlyDatesFrom(repeatingDate, repeatingDate, YEARS_TO_CHOOSE_FROM);

  return (
    <Field data-invalid={!!errors.date}>
      <FieldLabel htmlFor={`${id}-year`}>{t('specialDays.form.year')}</FieldLabel>
      <NativeSelect
        id={`${id}-year`}
        className="w-full"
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

function SpecialDayHoursFields() {
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const hours = useWatch({ control, name: 'hours' });

  return (
    <>
      <SpecialDayHoursField />
      {hours === specialDayHours.open && (
        <div className="flex flex-col gap-4">
          <OpeningPeriodsFields />
          <FieldError errors={[errors.periods?.root ?? errors.periods]} />
        </div>
      )}
    </>
  );
}

function SpecialDayHoursField() {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('specialDays.form.hours')}</FieldLegend>
      <RadioGroup
        value={hours.field.value}
        onValueChange={hours.field.onChange}
        className="flex flex-col gap-3 sm:flex-row sm:gap-6"
      >
        {specialDayHoursSchema.options.map((option) => (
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
