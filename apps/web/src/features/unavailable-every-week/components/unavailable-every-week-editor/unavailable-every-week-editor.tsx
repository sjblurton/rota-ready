import {
  needsEndsAt,
  needsStartsAt,
  quarterHourTimes,
  UNAVAILABLE_DAYS,
  UNAVAILABLE_TIMES,
  unavailableEveryWeekRequestSchema,
  type StaffMember,
  type UnavailableEveryWeek,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ChangeEvent } from 'react';
import {
  useController,
  useForm,
  useWatch,
  type Control,
  type FieldError as FormFieldError,
  type UseFormRegisterReturn,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import {
  useAddUnavailableEveryWeek,
  useRemoveUnavailableEveryWeek,
} from './unavailable-every-week-mutations/unavailable-every-week-mutations';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';

interface UnavailableEveryWeekEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

const blankForm: UnavailableEveryWeekForm = { days: '', time: 'all_day', startsAt: '', endsAt: '' };
const times = quarterHourTimes();
const timesAfterMidnight = times.slice(1);

export function UnavailableEveryWeekEditor({ venueId, staffMember }: UnavailableEveryWeekEditorProps) {
  const { t } = useTranslation();
  const entries = useUnavailableEveryWeekOf(venueId, staffMember.id);

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableEveryWeek.heading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableEveryWeek.explainer', { name: staffMember.name })}</p>
      {entries.length > 0 && (
        <ul
          aria-label={t('unavailableEveryWeek.listLabel', { name: staffMember.name })}
          className="divide-y rounded-md border"
        >
          {entries.map((entry) => (
            <UnavailableEveryWeekRow key={entry.id} venueId={venueId} entry={entry} />
          ))}
        </ul>
      )}
      <AddUnavailableEveryWeekForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}

function UnavailableEveryWeekRow({ venueId, entry }: { venueId: string; entry: UnavailableEveryWeek }) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const remove = useRemoveUnavailableEveryWeek(venueId, entry);
  const summary = summaryOf(entry);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="font-medium">{summary}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('unavailableEveryWeek.removeLabel', { summary })}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        {t('unavailableEveryWeek.remove')}
      </Button>
    </li>
  );
}

function AddUnavailableEveryWeekForm({ venueId, staffMember }: UnavailableEveryWeekEditorProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>({
    resolver: zodResolver(unavailableEveryWeekRequestSchema),
    defaultValues: blankForm,
  });
  const { errors } = form.formState;
  const time = useWatch({ control: form.control, name: 'time' });
  const add = useAddUnavailableEveryWeek(venueId, staffMember.id, {
    onSuccess: () => form.reset(blankForm, { keepFieldsRef: true }),
  });

  function clearEndsAtNotAfter(event: ChangeEvent<HTMLSelectElement>) {
    const endsAt = form.getValues('endsAt');
    if (endsAt && endsAt <= event.target.value) form.setValue('endsAt', '');
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.days}>
          <FieldLabel htmlFor={`${id}-days`}>{t('unavailableEveryWeek.days')}</FieldLabel>
          <NativeSelect
            id={`${id}-days`}
            className="w-full"
            aria-invalid={!!errors.days}
            aria-describedby={`${id}-days-error`}
            {...form.register('days')}
          >
            <NativeSelectOption value="">{t('unavailableEveryWeek.chooseDays')}</NativeSelectOption>
            {UNAVAILABLE_DAYS.map((days) => (
              <NativeSelectOption key={days} value={days}>
                {t(`unavailableEveryWeek.daysOption.${days}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-days-error`} errors={[errors.days]} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-time`}>{t('unavailableEveryWeek.time')}</FieldLabel>
          <NativeSelect id={`${id}-time`} className="w-full" {...form.register('time')}>
            {UNAVAILABLE_TIMES.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {t(`unavailableEveryWeek.timeOption.${option}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {needsStartsAt(time) && (
          <StartsAtField
            time={time}
            registration={form.register('startsAt', { onChange: clearEndsAtNotAfter })}
            error={errors.startsAt}
          />
        )}
        {needsEndsAt(time) && <EndsAtField time={time} control={form.control} />}
      </div>
      <Button type="submit" variant="outline" className="self-start" disabled={add.isPending}>
        {t('unavailableEveryWeek.add')}
      </Button>
      <UnavailableClashList
        venueId={venueId}
        staffMemberName={staffMember.name}
        clashingShifts={add.data?.clashingShifts}
      />
    </form>
  );
}

function StartsAtField({
  time,
  registration,
  error,
}: {
  time: 'after' | 'between';
  registration: UseFormRegisterReturn<'startsAt'>;
  error: FormFieldError | undefined;
}) {
  const { t } = useTranslation();
  const id = useId();
  const label = t(time === 'after' ? 'unavailableEveryWeek.after' : 'unavailableEveryWeek.from');
  const options = time === 'after' ? timesAfterMidnight : times;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...registration}
      >
        <NativeSelectOption value="">{t('unavailableEveryWeek.chooseTime')}</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {option}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

function EndsAtField({
  time,
  control,
}: {
  time: 'before' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
}) {
  const { t } = useTranslation();
  const id = useId();
  const startsAt = useWatch({ control, name: 'startsAt' });
  const endsAt = useController({ control, name: 'endsAt' });
  const error = endsAt.fieldState.error;
  const label = t(time === 'before' ? 'unavailableEveryWeek.before' : 'unavailableEveryWeek.until');
  const options = time === 'between' ? times.filter((option) => !startsAt || option > startsAt) : timesAfterMidnight;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...endsAt.field}
        value={endsAt.field.value ?? ''}
      >
        <NativeSelectOption value="">{t('unavailableEveryWeek.chooseTime')}</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {option}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
