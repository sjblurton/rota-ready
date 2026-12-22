import { declineFormSchema, shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { useRespondToShift } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface DeclineShiftFormProps {
  token: string;
  shift: StaffLinkShift;
  onDone: () => void;
}

export function DeclineShiftForm({ token, shift, onDone }: DeclineShiftFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({
    resolver: zodResolver(declineFormSchema),
    defaultValues: { declineReason: shift.declineReason ?? '' },
  });
  const { errors } = form.formState;
  const decline = useRespondToShift(token, shift, { onSuccess: onDone });

  function onSubmit({ declineReason }: z.output<typeof declineFormSchema>) {
    decline.mutate({ response: shiftResponse.declined, declineReason });
  }

  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <FieldGroup>
        <Field data-invalid={!!errors.declineReason}>
          <FieldLabel htmlFor={`${id}-reason`}>{t('staffLink.page.declineReason')}</FieldLabel>
          <Input
            id={`${id}-reason`}
            aria-invalid={!!errors.declineReason}
            aria-describedby={`${id}-reason-error`}
            {...form.register('declineReason')}
          />
          <FieldError id={`${id}-reason-error`} errors={[errors.declineReason]} />
        </Field>
      </FieldGroup>
      <DialogActions
        second={{ label: t('staffLink.page.declineCancel') }}
        main={{
          label: t('staffLink.page.declineSubmit'),
          isSubmit: true,
          isDestructive: true,
          isDisabled: decline.isPending,
        }}
      />
    </form>
  );
}
