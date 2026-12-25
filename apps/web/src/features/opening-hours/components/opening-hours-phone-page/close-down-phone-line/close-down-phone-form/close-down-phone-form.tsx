import type { Department } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field } from '@/components/field/field';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLabel } from '@/components/field-label/field-label';
import { Input } from '@/components/input/input';
import { useCloseDownPhoneForm } from './use-close-down-phone-form';

type CloseDownPhoneFormProps = { venueId: string; department: Department; onDone: () => void };

export function CloseDownPhoneForm({ venueId, department, onDone }: CloseDownPhoneFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { formRef, register, error, isSaving, submit } = useCloseDownPhoneForm({ venueId, department, onDone });

  return (
    <form ref={formRef} noValidate onSubmit={(event) => void submit(event)}>
      <DialogBody>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('openingHours.onPhone.closeDownLabel')}</FieldLabel>
          <Input
            id={id}
            type="number"
            inputMode="numeric"
            look="tall"
            aria-invalid={!!error}
            aria-describedby={`${id}-description ${id}-error`}
            {...register('closeDownMinutes', { valueAsNumber: true })}
          />
          <FieldDescription id={`${id}-description`}>{t('openingHours.onPhone.closeDownHelp')}</FieldDescription>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" disabled={isSaving}>
          {t('openingHours.edit.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
