import {
  unavailableDateRequestSchema,
  type StaffMember,
  type UnavailableDate,
  type UnavailableDateForm,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/date-picker/date-picker';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import {
  useAddUnavailableDate,
  useRemoveUnavailableDate,
} from './unavailable-date-mutations/unavailable-date-mutations';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

interface UnavailableDatesEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

const blankForm: UnavailableDateForm = { firstDate: '', lastDate: '', note: '' };

export function UnavailableDatesEditor({ venueId, staffMember }: UnavailableDatesEditorProps) {
  const { t } = useTranslation();
  const unavailableDates = useUnavailableDatesOf(venueId, staffMember.id);

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableDates.onDatesHeading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableDates.explainer', { name: staffMember.name })}</p>
      {unavailableDates.length > 0 && (
        <ul
          aria-label={t('unavailableDates.listLabel', { name: staffMember.name })}
          className="divide-y rounded-md border"
        >
          {unavailableDates.map((unavailableDate) => (
            <UnavailableDateRow key={unavailableDate.id} venueId={venueId} unavailableDate={unavailableDate} />
          ))}
        </ul>
      )}
      <AddUnavailableDateForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}

function UnavailableDateRow({ venueId, unavailableDate }: { venueId: string; unavailableDate: UnavailableDate }) {
  const { t } = useTranslation();
  const { datesOf } = useUnavailableDateText(venueId);
  const remove = useRemoveUnavailableDate(venueId, unavailableDate);
  const dates = datesOf(unavailableDate);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{dates}</span>
        {unavailableDate.note && <span className="break-words text-muted-foreground">{unavailableDate.note}</span>}
      </span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('unavailableDates.removeLabel', { dates })}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        {t('unavailableDates.remove')}
      </Button>
    </li>
  );
}

function AddUnavailableDateForm({ venueId, staffMember }: UnavailableDatesEditorProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm<UnavailableDateForm, unknown, UnavailableDateRequest>({
    resolver: zodResolver(unavailableDateRequestSchema),
    defaultValues: blankForm,
  });
  const { errors } = form.formState;
  const firstDate = useWatch({ control: form.control, name: 'firstDate' });
  const add = useAddUnavailableDate(venueId, staffMember.id, {
    onSuccess: () => form.reset(blankForm, { keepFieldsRef: true }),
  });

  useFocusOnMount(form.setFocus, 'firstDate');

  return (
    <form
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
                  if (lastDate && lastDate < firstDate) form.setValue('lastDate', '');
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
