import type { UnavailableDateRequest } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { UnavailableDateFields } from '@/features/unavailable-dates/components/unavailable-date-fields/unavailable-date-fields';
import { useUnavailableDateForm } from '@/features/unavailable-dates/hooks/use-unavailable-date-form/use-unavailable-date-form';

interface AddUnavailableDatePageFormProps {
  isSaving: boolean;
  onSave: (request: UnavailableDateRequest) => void;
}

export function AddUnavailableDatePageForm({ isSaving, onSave }: AddUnavailableDatePageFormProps) {
  const { t } = useTranslation();
  const { form, unsavedChangesRef } = useUnavailableDateForm();

  return (
    <form ref={unsavedChangesRef} noValidate onSubmit={(event) => void form.handleSubmit(onSave)(event)}>
      <DialogBody>
        <UnavailableDateFields form={form} />
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            {t('staff.sections.cancel')}
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isSaving}>
          {t('staff.sections.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}
