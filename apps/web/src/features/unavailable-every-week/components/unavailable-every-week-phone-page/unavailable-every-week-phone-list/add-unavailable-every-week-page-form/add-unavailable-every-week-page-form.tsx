import type { UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { UnavailableEveryWeekFields } from '@/features/unavailable-every-week/components/unavailable-every-week-fields/unavailable-every-week-fields';
import { useUnavailableEveryWeekForm } from '@/features/unavailable-every-week/hooks/use-unavailable-every-week-form/use-unavailable-every-week-form';

interface AddUnavailableEveryWeekPageFormProps {
  isSaving: boolean;
  onSave: (request: UnavailableEveryWeekRequest) => void;
}

export function AddUnavailableEveryWeekPageForm({ isSaving, onSave }: AddUnavailableEveryWeekPageFormProps) {
  const { t } = useTranslation();
  const { form, unsavedChangesRef } = useUnavailableEveryWeekForm();

  return (
    <form ref={unsavedChangesRef} noValidate onSubmit={(event) => void form.handleSubmit(onSave)(event)}>
      <DialogBody>
        <UnavailableEveryWeekFields form={form} />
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
