import {
  unavailableDateRequestSchema,
  type StaffMember,
  type UnavailableDateForm,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { DatePicker } from '@/components/date-picker/date-picker';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import { useAddUnavailableDate } from '../unavailable-date-mutations/unavailable-date-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

interface AddUnavailableDateFormProps {
  venueId: string;
  staffMember: StaffMember;
}

const blankForm: UnavailableDateForm = { firstDate: '', lastDate: '', note: '' };

export function AddUnavailableDateForm({ venueId, staffMember }: AddUnavailableDateFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm<UnavailableDateForm, unknown, UnavailableDateRequest>({
    resolver: zodResolver(unavailableDateRequestSchema),
    defaultValues: blankForm,
  });
  const { errors } = form.formState;
  const firstDate = useWatch({ control: form.control, name: 'firstDate' });
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);
  const add = useAddUnavailableDate(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: () => form.reset(blankForm, { keepFieldsRef: true }),
    },
  );

  useFocusOnMount(form.setFocus, 'firstDate');

  return (
    <form
      ref={unsavedChangesRef}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.firstDate}>
          <FieldLabel id={`${id}-first-label`} htmlFor={`${id}-first`}>
            {t('unavailableDates.firstDate')}
          </FieldLabel>
          <Controller
            control={form.control}
            name="firstDate"
            render={({ field }) => (
              <DatePicker
                id={`${id}-first`}
                labelId={`${id}-first-label`}
                ref={field.ref}
                value={field.value}
                invalid={!!errors.firstDate}
                describedBy={`${id}-first-error`}
                onChange={(firstDate) => {
                  field.onChange(firstDate);
                  const lastDate = form.getValues('lastDate');
                  if (lastDate && lastDate < firstDate) {
                    form.setValue('lastDate', '');
                  }
                }}
              />
            )}
          />
          <FieldError id={`${id}-first-error`} errors={[errors.firstDate]} />
        </Field>
        <Field data-invalid={!!errors.lastDate}>
          <FieldLabel id={`${id}-last-label`} htmlFor={`${id}-last`}>
            {t('unavailableDates.lastDate')}
          </FieldLabel>
          <Controller
            control={form.control}
            name="lastDate"
            render={({ field }) => (
              <DatePicker
                id={`${id}-last`}
                labelId={`${id}-last-label`}
                ref={field.ref}
                value={field.value ?? ''}
                notBefore={firstDate}
                invalid={!!errors.lastDate}
                describedBy={`${id}-last-error`}
                onChange={field.onChange}
              />
            )}
          />
          <FieldError id={`${id}-last-error`} errors={[errors.lastDate]} />
        </Field>
      </div>
      <Field data-invalid={!!errors.note}>
        <FieldLabel htmlFor={`${id}-note`}>{t('unavailableDates.note')}</FieldLabel>
        <Input
          id={`${id}-note`}
          placeholder={t('unavailableDates.notePlaceholder')}
          aria-invalid={!!errors.note}
          aria-describedby={`${id}-note-description ${id}-note-error`}
          {...form.register('note')}
        />
        <FieldDescription id={`${id}-note-description`}>{t('unavailableDates.noteDescription')}</FieldDescription>
        <FieldError id={`${id}-note-error`} errors={[errors.note]} />
      </Field>
      <Button type="submit" variant="outline" className="self-start" disabled={add.isPending}>
        {t('unavailableDates.add')}
      </Button>
      <UnavailableClashList
        venueId={venueId}
        staffMemberName={staffMember.name}
        clashingShifts={add.data?.clashingShifts}
      />
    </form>
  );
}
