import { shiftNeedFieldsOf, type ShiftNeed } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { ShiftNeedFields } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { CancelButton } from '../../cancel-button/cancel-button';
import { useEditShiftNeed, useRemoveShiftNeed } from '../../shift-need-mutations/shift-need-mutations';
import { useShiftNeedForm } from '../../use-shift-need-form';

type EditShiftNeedFormProps = {
  department: DepartmentRef;
  shiftNeed: ShiftNeed;
  onDone: () => void;
};

export function EditShiftNeedForm({ department, shiftNeed, onDone }: EditShiftNeedFormProps) {
  const { t } = useTranslation();
  const form = useShiftNeedForm(shiftNeed.weekday, { shiftNeeds: [shiftNeedFieldsOf(shiftNeed)] });
  const edit = useEditShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const remove = useRemoveShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const isSaving = edit.isPending || remove.isPending;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((request) => edit.mutate(request))(event)}
      >
        <ShiftNeedFields department={department} name="shiftNeeds.0" />
        <DialogFooter className="lg:justify-between">
          <Button type="button" variant="destructive" disabled={isSaving} onClick={() => remove.mutate(undefined)}>
            {t('shiftNeeds.edit.remove')}
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <CancelButton />
            <Button type="submit" disabled={isSaving}>
              {t('shiftNeeds.form.save')}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
