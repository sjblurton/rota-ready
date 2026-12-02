import {
  formatLocalDate,
  specialDayFormSchema,
  specialDayHours,
  specialDayHoursSchema,
  type SpecialDay,
  type SpecialDayForm,
  type SpecialDayRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/special-day-mutations';

const blankPeriod = { opensAt: '', closesAt: '' };

function specialDayFormValues(specialDay?: SpecialDay): SpecialDayForm {
  if (!specialDay) return { date: '', note: '', hours: specialDayHours.closed, periods: [blankPeriod] };
  const { date, note, periods } = specialDay;
  return periods.length > 0
    ? { date, note: note ?? '', hours: specialDayHours.open, periods }
    : { date, note: note ?? '', hours: specialDayHours.closed, periods: [blankPeriod] };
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
        <SpecialDayFields />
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
  const date = formatLocalDate(specialDay.date, { withYear: true });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t('specialDays.edit.label', { date })}>
          {t('specialDays.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('specialDays.form.editTitle', { date })}</DialogTitle>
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
  const edit = useEditSpecialDay(venueId, specialDay.id, { form, onSuccess: onDone });
  const remove = useRemoveSpecialDay(venueId, specialDay.id, { onSuccess: onDone });
  const saving = edit.isPending || remove.isPending;

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit((request) => edit.mutate(request))}>
        <SpecialDayFields />
        <DialogFooter>
          <Button
            type="button"
            variant="destructive"
            className="sm:mr-auto"
            disabled={saving}
            onClick={() => remove.mutate()}
          >
            {t('specialDays.form.remove')}
          </Button>
          <CancelButton />
          <SaveButton saving={saving} />
        </DialogFooter>
      </form>
    </FormProvider>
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

function SpecialDayFields() {
  const { t } = useTranslation();
  const id = useId();
  const { register, control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const hours = useWatch({ control, name: 'hours' });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.date}>
          <FieldLabel htmlFor={`${id}-date`}>{t('specialDays.form.date')}</FieldLabel>
          <Input
            id={`${id}-date`}
            type="date"
            aria-invalid={!!errors.date}
            aria-describedby={`${id}-date-error`}
            {...register('date')}
          />
          <FieldError id={`${id}-date-error`} errors={[errors.date]} />
        </Field>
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
      </div>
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
