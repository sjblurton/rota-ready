import { coverFormSchema, type StaffLinkShift } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { useSetCoverRequest } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { AskForCoverLayout } from './ask-for-cover-layout/ask-for-cover-layout';

interface AskForCoverFormProps {
  token: string;
  shift: StaffLinkShift;
  isShiftRemoved: boolean;
  onDone: () => void;
  onAnswered: () => void;
}

export function AskForCoverForm({ token, shift, isShiftRemoved, onDone, onAnswered }: AskForCoverFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(coverFormSchema), defaultValues: { reason: '' } });
  const { errors } = form.formState;
  const ask = useSetCoverRequest(token, shift, {
    onSuccess: onDone,
    onAnswered,
    saysShiftRemovedItself: true,
  });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: ask.isPending });

  function onSubmit({ reason }: z.output<typeof coverFormSchema>) {
    ask.mutate({ asking: true, reason });
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
    >
      <AskForCoverLayout
        isShiftRemoved={isShiftRemoved}
        fields={
          <FieldGroup>
            <Field data-invalid={!!errors.reason}>
              <FieldLabel htmlFor={`${id}-reason`}>{t('staffLink.page.coverReason')}</FieldLabel>
              <Input
                id={`${id}-reason`}
                aria-invalid={!!errors.reason}
                aria-describedby={`${id}-reason-hint ${id}-reason-error`}
                {...form.register('reason')}
              />
              <FieldDescription id={`${id}-reason-hint`}>{t('staffLink.page.coverReasonHint')}</FieldDescription>
              <FieldError id={`${id}-reason-error`} errors={[errors.reason]} />
            </Field>
          </FieldGroup>
        }
        buttons={
          <>
            <DialogClose asChild>
              <DialogCancel>{t('staffLink.page.coverCancel')}</DialogCancel>
            </DialogClose>
            <Button type="submit" disabled={ask.isPending || isShiftRemoved}>
              {t('staffLink.page.coverSubmit')}
            </Button>
          </>
        }
      />
    </form>
  );
}
