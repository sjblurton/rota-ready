import {
  needsEndsAt,
  needsStartsAt,
  UNAVAILABLE_DAYS,
  UNAVAILABLE_TIMES,
  unavailableEveryWeekRequestSchema,
  type StaffMember,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import { useAddUnavailableEveryWeek } from '../unavailable-every-week-mutations/unavailable-every-week-mutations';
import { EndsAtField } from './ends-at-field/ends-at-field';
import { StartsAtField } from './starts-at-field/starts-at-field';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

interface AddUnavailableEveryWeekFormProps {
  venueId: string;
  staffMember: StaffMember;
}

const blankForm: UnavailableEveryWeekForm = { days: '', time: 'all_day', startsAt: '', endsAt: '' };

export function AddUnavailableEveryWeekForm({ venueId, staffMember }: AddUnavailableEveryWeekFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>({
    resolver: zodResolver(unavailableEveryWeekRequestSchema),
    defaultValues: blankForm,
  });
  const { errors } = form.formState;
  const time = useWatch({ control: form.control, name: 'time' });
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);
  const add = useAddUnavailableEveryWeek(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: () => form.reset(blankForm, { keepFieldsRef: true }),
    },
  );

  function clearEndsAtNotAfter(startsAt: string) {
    const endsAt = form.getValues('endsAt');
    if (endsAt && endsAt <= startsAt) {
      form.setValue('endsAt', '');
    }
  }

  function clearMidnightNotOffered(event: ChangeEvent<HTMLSelectElement>) {
    const picked = event.target.value;
    if (picked === 'after' && form.getValues('startsAt') === '00:00') {
      form.setValue('startsAt', '');
    }
    if (picked === 'before' && form.getValues('endsAt') === '00:00') {
      form.setValue('endsAt', '');
    }
  }

  return (
    <form
      ref={unsavedChangesRef}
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
          <NativeSelect
            id={`${id}-time`}
            className="w-full"
            {...form.register('time', { onChange: clearMidnightNotOffered })}
          >
            {UNAVAILABLE_TIMES.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {t(`unavailableEveryWeek.timeOption.${option}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {needsStartsAt(time) && <StartsAtField time={time} control={form.control} onPick={clearEndsAtNotAfter} />}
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
