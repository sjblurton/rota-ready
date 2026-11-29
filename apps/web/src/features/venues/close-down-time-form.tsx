import { closeDownTimeRequestSchema, type CloseDownTimeRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useUpdateVenue } from '@/features/venues/venue-mutations';
import { venueQuery } from '@/features/venues/venue-queries';

export function CloseDownTimeForm({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const form = useForm({
    resolver: zodResolver(closeDownTimeRequestSchema),
    defaultValues: { closeDownMinutes: venue.closeDownMinutes },
  });
  const save = useUpdateVenue(venueId);
  const error = form.formState.errors.closeDownMinutes;

  function onSubmit(request: CloseDownTimeRequest) {
    save.mutate(request);
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-md border bg-muted/30 p-3"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor="close-down-minutes">{t('closeDownTime.label')}</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="close-down-minutes"
            type="number"
            inputMode="numeric"
            className="w-24"
            aria-invalid={!!error}
            aria-describedby="close-down-minutes-unit close-down-minutes-description close-down-minutes-error"
            {...form.register('closeDownMinutes', { valueAsNumber: true })}
          />
          <span id="close-down-minutes-unit" className="text-sm">
            {t('closeDownTime.unit')}
          </span>
        </div>
        <FieldDescription id="close-down-minutes-description">
          {t('closeDownTime.description')}
        </FieldDescription>
        <FieldError id="close-down-minutes-error" errors={[error]} />
      </Field>
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {t('closeDownTime.submit')}
      </Button>
    </form>
  );
}
