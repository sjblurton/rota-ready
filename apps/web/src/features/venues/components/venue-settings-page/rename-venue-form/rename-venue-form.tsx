import { renameVenueRequestSchema, type RenameVenueRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Button } from '@/shadcn/components/ui/button';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { VenueNameField } from '@/features/venues/components/venue-name-field/venue-name-field';
import { useRenameVenue } from '@/features/venues/queries/venue-mutations/venue-mutations';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type RenameVenueFormProps = {
  venueId: string;
  layout: 'card' | 'dialog';
  onDone?: () => void;
};

export function RenameVenueForm({ venueId, layout, onDone }: RenameVenueFormProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const form = useForm({
    resolver: zodResolver(renameVenueRequestSchema),
    defaultValues: { name: venue.name },
  });
  const rename = useRenameVenue(venueId, { onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: rename.isPending });

  function onSubmit(request: RenameVenueRequest) {
    rename.mutate(request);
  }

  const saveLabels = {
    card: t('venue.rename.submit'),
    dialog: t('venue.rename.save'),
  };

  const save = (
    <Button type="submit" disabled={rename.isPending}>
      {saveLabels[layout]}
    </Button>
  );

  const field = (
    <FieldGroup>
      <VenueNameField />
    </FieldGroup>
  );

  return (
    <FormProvider {...form}>
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        {layout === 'card' && (
          <>
            {field}
            {save}
          </>
        )}
        {layout === 'dialog' && (
          <>
            <DialogBody>{field}</DialogBody>
            <DialogFooter>{save}</DialogFooter>
          </>
        )}
      </form>
    </FormProvider>
  );
}
