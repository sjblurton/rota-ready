import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldError } from '@/components/field-error/field-error';
import { FieldLabel } from '@/components/field-label/field-label';
import { Field } from '@/components/field/field';
import { Input } from '@/components/input/input';
import { Button } from '@/shadcn/components/ui/button';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { AppIconPreview } from './app-icon-preview/app-icon-preview';
import { useStaffAppForm } from './use-staff-app-form';

const layoutLooks = {
  card: {
    iconAndFields: 'flex items-center gap-6',
    fields: 'grid flex-1 grid-cols-2 items-start gap-4',
    save: 'self-start',
  },
  dialog: { iconAndFields: 'flex flex-col gap-5', fields: 'flex flex-col gap-5', save: '' },
};

type StaffAppFormProps = {
  venueId: string;
  layout: 'card' | 'dialog';
  onDone?: () => void;
};

export function StaffAppForm({ venueId, layout, onDone }: StaffAppFormProps) {
  const { t } = useTranslation();
  const { form, formRef, automatic, letters, isSaving, onSubmit } = useStaffAppForm(venueId, onDone);
  const { errors } = form.formState;

  const saveLabels = {
    card: t('venue.staffApp.submit'),
    dialog: t('venue.staffApp.save'),
  };

  const looks = layoutLooks[layout];

  const save = (
    <Button type="submit" className={looks.save} disabled={isSaving}>
      {saveLabels[layout]}
    </Button>
  );

  const fields = (
    <FieldGroup>
      <div className={looks.iconAndFields}>
        <AppIconPreview letters={letters} />
        <div className={looks.fields}>
          <Field data-invalid={!!errors.letters}>
            <FieldLabel htmlFor="app-letters">{t('venue.staffApp.letters')}</FieldLabel>
            <Input
              id="app-letters"
              autoComplete="off"
              readOnly={isSaving}
              aria-invalid={!!errors.letters}
              aria-describedby="app-letters-hint app-letters-error"
              {...form.register('letters')}
            />
            <FieldDescription id="app-letters-hint">
              {t('venue.staffApp.lettersHint', { letters: automatic.letters })}
            </FieldDescription>
            <FieldError id="app-letters-error" errors={[errors.letters]} />
          </Field>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="app-name">{t('venue.staffApp.name')}</FieldLabel>
            <Input
              id="app-name"
              autoComplete="off"
              readOnly={isSaving}
              aria-invalid={!!errors.name}
              aria-describedby="app-name-hint app-name-error"
              {...form.register('name')}
            />
            <FieldDescription id="app-name-hint">
              {t('venue.staffApp.nameHint', { name: automatic.name })}
            </FieldDescription>
            <FieldError id="app-name-error" errors={[errors.name]} />
          </Field>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{t('venue.staffApp.installed')}</p>
    </FieldGroup>
  );

  return (
    <form ref={formRef} noValidate className="flex flex-col gap-6" onSubmit={(event) => void onSubmit(event)}>
      {layout === 'card' && (
        <>
          {fields}
          {save}
        </>
      )}
      {layout === 'dialog' && (
        <>
          <DialogBody>{fields}</DialogBody>
          <DialogFooter>{save}</DialogFooter>
        </>
      )}
    </form>
  );
}
