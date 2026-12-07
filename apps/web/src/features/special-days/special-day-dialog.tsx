import {
  departmentFormHours,
  departmentFormHoursSchema,
  departmentHours,
  formatLocalDate,
  formatYear,
  specialDayFormSchema,
  specialDayHours,
  specialDayHoursSchema,
  specialDayOn,
  type BankHoliday,
  type Department,
  type SpecialDay,
  type SpecialDayForm,
  type SpecialDayRequest,
  yearlyDatesFrom,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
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
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { departmentsQuery } from '@/features/departments/department-queries';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import { shownDateOf } from '@/features/special-days/special-day-shown-date';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/special-day-mutations';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';

const blankPeriod = { opensAt: '', closesAt: '' };
const YEARS_TO_CHOOSE_FROM = 5;

const changeScope = { everyYear: 'everyYear', oneYear: 'oneYear' } as const;
type ChangeScope = (typeof changeScope)[keyof typeof changeScope];
const changeScopes = Object.values(changeScope);

const repetition = { oneOff: 'oneOff', repeating: 'repeating', bankHoliday: 'bankHoliday' } as const;

function repetitionOf(specialDay: SpecialDay) {
  if (specialDay.followsBankHoliday) return repetition.bankHoliday;
  return specialDay.repeatsEveryYear ? repetition.repeating : repetition.oneOff;
}

function bankHolidayFollowedBy(specialDay: SpecialDay): BankHoliday | null {
  return specialDay.followsBankHoliday && { title: specialDay.followsBankHoliday.title, date: specialDay.date };
}

function withBankHoliday(request: SpecialDayRequest, bankHoliday: BankHoliday | null): SpecialDayRequest {
  const followsBankHoliday = request.repeatsEveryYear && bankHoliday?.date === request.date;
  return { ...request, followsBankHoliday };
}

type DepartmentFormValues = SpecialDayForm['departments'][number];

function departmentFormValues(
  { id }: Department,
  specialDay: SpecialDay | null,
): DepartmentFormValues {
  const choice = specialDay?.departments.find(({ departmentId }) => departmentId === id);
  if (choice?.hours === departmentHours.open) return { departmentId: id, hours: choice.hours, periods: choice.periods };
  return { departmentId: id, hours: choice?.hours ?? departmentFormHours.sameAsEveryDepartment, periods: [blankPeriod] };
}

function departmentsFormValues(departments: Department[], specialDay: SpecialDay | null): DepartmentFormValues[] {
  if (departments.length < 2) return [];
  return departments.map((department) => departmentFormValues(department, specialDay));
}

function newSpecialDayFormValues(bankHoliday: BankHoliday | null, departments: Department[]): SpecialDayForm {
  const closed = {
    hours: specialDayHours.closed,
    periods: [blankPeriod],
    departments: departmentsFormValues(departments, null),
  };
  if (!bankHoliday) return { date: '', note: '', repeatsEveryYear: false, ...closed };
  return { date: bankHoliday.date, note: bankHoliday.title, repeatsEveryYear: true, ...closed };
}

function specialDayFormValues(specialDay: SpecialDay, departments: Department[]): SpecialDayForm {
  const { date, note, periods, repeatsEveryYear } = specialDay;
  const details = {
    date,
    note: note ?? '',
    repeatsEveryYear,
    departments: departmentsFormValues(departments, specialDay),
  };
  return periods.length > 0
    ? { ...details, hours: specialDayHours.open, periods }
    : { ...details, hours: specialDayHours.closed, periods: [blankPeriod] };
}

function useSpecialDayForm(defaultValues: SpecialDayForm) {
  return useForm<SpecialDayForm, unknown, SpecialDayRequest>({
    resolver: zodResolver(specialDayFormSchema),
    defaultValues,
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
        <AddSpecialDayForm venueId={venueId} bankHoliday={null} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function MakeBankHolidayASpecialDayDialog({ venueId, bankHoliday }: { venueId: string; bankHoliday: BankHoliday }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const date = formatLocalDate(bankHoliday.date, { withYear: true });
  if (specialDayOn(bankHoliday.date, specialDays)) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t('specialDays.fromBankHoliday.label', { title: bankHoliday.title, date })}>
          {t('specialDays.fromBankHoliday.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('specialDays.fromBankHoliday.title', { title: bankHoliday.title })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <AddSpecialDayForm venueId={venueId} bankHoliday={bankHoliday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface AddSpecialDayFormProps {
  venueId: string;
  bankHoliday: BankHoliday | null;
  onDone: () => void;
}

function AddSpecialDayForm({ venueId, bankHoliday, onDone }: AddSpecialDayFormProps) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(newSpecialDayFormValues(bankHoliday, departments));
  const add = useAddSpecialDay(venueId, { form, onSuccess: onDone });

  function save(request: SpecialDayRequest) {
    add.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField />
          <NoteField />
        </div>
        <SpecialDayHoursFields departments={departments} />
        <RepeatEveryYearField bankHoliday={bankHoliday} />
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
  const repeats = repetitionOf(specialDay);
  const title = specialDay.followsBankHoliday?.title;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t(`specialDays.edit.label.${repeats}`, { date, title })}>
          {t('specialDays.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(`specialDays.form.editTitle.${repeats}`, { date, title })}</DialogTitle>
          <DialogDescription>{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <EditSpecialDayForm venueId={venueId} specialDay={specialDay} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditSpecialDayForm({ venueId, specialDay, onDone }: EditSpecialDayDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(specialDayFormValues(specialDay, departments));
  const bankHoliday = bankHolidayFollowedBy(specialDay);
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
    else edit.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(save)}>
        {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
          <NoteField />
        </div>
        <SpecialDayHoursFields departments={departments} />
        {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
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

function RepeatEveryYearField({ bankHoliday }: { bankHoliday: BankHoliday | null }) {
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

function YearField({ specialDay }: { specialDay: SpecialDay }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const date = useController({ control, name: 'date' });
  const yearlyDates =
    specialDay.followsBankHoliday?.dates.slice(0, YEARS_TO_CHOOSE_FROM) ??
    yearlyDatesFrom(specialDay.date, specialDay.date, YEARS_TO_CHOOSE_FROM);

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

function SpecialDayHoursFields({ departments }: { departments: Department[] }) {
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const hours = useWatch({ control, name: 'hours' });
  const hasSeveralDepartments = departments.length > 1;

  return (
    <>
      <SpecialDayHoursField forEveryDepartment={hasSeveralDepartments} />
      {hours === specialDayHours.open && (
        <div className="flex flex-col gap-4">
          <OpeningPeriodsFields />
          <FieldError errors={[errors.periods?.root ?? errors.periods]} />
        </div>
      )}
      {hasSeveralDepartments && <DepartmentsHoursFields departments={departments} />}
    </>
  );
}

function SpecialDayHoursField({ forEveryDepartment }: { forEveryDepartment: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">
        {forEveryDepartment ? t('specialDays.form.hoursForEveryDepartment') : t('specialDays.form.hours')}
      </FieldLegend>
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

function DepartmentsHoursFields({ departments }: { departments: Department[] }) {
  const { t } = useTranslation();

  return (
    <FieldSet className="gap-4">
      <FieldLegend variant="label">{t('specialDays.form.departments')}</FieldLegend>
      <FieldDescription>{t('specialDays.form.departmentsDescription')}</FieldDescription>
      {departments.map((department, index) => (
        <DepartmentHoursFields key={department.id} department={department} index={index} />
      ))}
    </FieldSet>
  );
}

function DepartmentHoursFields({ department, index }: { department: Department; index: number }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: `departments.${index}.hours` });
  const periodsError = formState.errors.departments?.[index]?.periods;

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={id}>{department.name}</FieldLabel>
        <NativeSelect id={id} className="w-full" {...hours.field}>
          {departmentFormHoursSchema.options.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {t(`specialDays.form.departmentHours.${option}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {hours.field.value === departmentFormHours.open && (
        <FieldSet className="gap-4 rounded-md border p-3">
          <FieldLegend variant="label">{t('specialDays.form.departmentPeriods', { department: department.name })}</FieldLegend>
          <OpeningPeriodsFields name={`departments.${index}.periods`} />
          <FieldError errors={[periodsError?.root ?? periodsError]} />
        </FieldSet>
      )}
    </div>
  );
}
