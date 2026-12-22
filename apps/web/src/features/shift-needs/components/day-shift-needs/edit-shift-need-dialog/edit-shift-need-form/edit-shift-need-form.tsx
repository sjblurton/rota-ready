import { shiftNeedFieldsOf, type ShiftNeed } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { ShiftNeedFields } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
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
        <DialogActions
          more={[
            {
              label: t('shiftNeeds.edit.remove'),
              isDestructive: true,
              isDisabled: isSaving,
              onClick: () => remove.mutate(undefined),
            },
          ]}
          second={{ label: t('shiftNeeds.form.cancel') }}
          main={{ label: t('shiftNeeds.form.save'), isSubmit: true, isDisabled: isSaving }}
        />
      </form>
    </FormProvider>
  );
}
