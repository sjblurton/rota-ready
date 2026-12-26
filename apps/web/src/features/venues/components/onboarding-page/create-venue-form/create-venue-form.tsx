import { createVenueRequestSchema, DEFAULT_TIME_ZONE, type CreateVenueRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { VenueNameField } from '@/features/venues/components/venue-name-field/venue-name-field';
import { useCreateVenue } from '@/features/venues/queries/venue-mutations/venue-mutations';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

const timeZones = Intl.supportedValuesOf('timeZone');

export function CreateVenueForm() {
  const { t } = useTranslation();
  const form = useForm({
    resolver: zodResolver(createVenueRequestSchema),
    defaultValues: { name: '', timeZone: DEFAULT_TIME_ZONE },
  });
  const { errors } = form.formState;
  const venueMutation = useCreateVenue();

  function onSubmit(request: CreateVenueRequest) {
    venueMutation.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldGroup>
          <VenueNameField />
          <Field data-invalid={!!errors.timeZone}>
            <FieldLabel htmlFor="timeZone">{t('venue.timeZone')}</FieldLabel>
            <NativeSelect
              id="timeZone"
              look="full"
              aria-invalid={!!errors.timeZone}
              aria-describedby="timeZone-error"
              {...form.register('timeZone')}
            >
              {timeZones.map((timeZone) => (
                <NativeSelectOption key={timeZone} value={timeZone}>
                  {timeZone}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <FieldError id="timeZone-error" errors={[errors.timeZone]} />
          </Field>
        </FieldGroup>
        <FullSizeButton type="submit" disabled={venueMutation.isPending}>
          {t('onboarding.submit')}
        </FullSizeButton>
      </form>
    </FormProvider>
  );
}
