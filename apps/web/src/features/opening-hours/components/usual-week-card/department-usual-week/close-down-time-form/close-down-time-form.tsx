import { closeDownTimeRequestSchema, type CloseDownTimeRequest, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field } from '@/components/field/field';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLabel } from '@/components/field-label/field-label';
import { Input } from '@/components/input/input';
import { useSetCloseDownTime } from '@/features/departments/queries/department-mutations/department-mutations';

type CloseDownTimeFormProps = { venueId: string; department: Department };

export function CloseDownTimeForm({ venueId, department }: CloseDownTimeFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({
    resolver: zodResolver(closeDownTimeRequestSchema),
    defaultValues: { closeDownMinutes: department.closeDownMinutes },
  });
  const save = useSetCloseDownTime({ venueId, departmentId: department.id });
  const error = form.formState.errors.closeDownMinutes;

  function onSubmit(request: CloseDownTimeRequest) {
    save.mutate(request);
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-md border bg-muted/30 p-3"
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={`${id}-minutes`}>{t('closeDownTime.label')}</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id={`${id}-minutes`}
            type="number"
            inputMode="numeric"
            look="short"
            aria-invalid={!!error}
            aria-describedby={`${id}-unit ${id}-description ${id}-error`}
            {...form.register('closeDownMinutes', { valueAsNumber: true })}
          />
          <span id={`${id}-unit`} className="text-sm">
            {t('closeDownTime.unit')}
          </span>
        </div>
        <FieldDescription id={`${id}-description`}>{t('closeDownTime.description')}</FieldDescription>
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {t('closeDownTime.submit')}
      </Button>
    </form>
  );
}
