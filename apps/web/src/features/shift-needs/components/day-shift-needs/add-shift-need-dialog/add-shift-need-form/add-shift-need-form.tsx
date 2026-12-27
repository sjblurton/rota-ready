import { newShiftNeedFieldValues, type Weekday } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { ShiftNeedFields } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useDepartmentRoles } from '@/features/shift-needs/hooks/use-department-roles/use-department-roles';
import { CancelButton } from '../../cancel-button/cancel-button';
import { useAddShiftNeed } from '../../shift-need-mutations/shift-need-mutations';
import { useShiftNeedForm } from '../../use-shift-need-form';
import { NoRolesInDepartment } from './no-roles-in-department/no-roles-in-department';

type AddShiftNeedFormProps = {
  department: DepartmentRef;
  weekday: Weekday;
  onDone: () => void;
};

export function AddShiftNeedForm({ department, weekday, onDone }: AddShiftNeedFormProps) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const form = useShiftNeedForm(weekday, {
    shiftNeeds: [newShiftNeedFieldValues(firstRole?.id ?? '')],
  });
  const add = useAddShiftNeed(department, { onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: add.isPending });

  if (!firstRole) {
    return <NoRolesInDepartment />;
  }

  return (
    <FormProvider {...form}>
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
      >
        <DialogBody>
          <ShiftNeedFields department={department} name="shiftNeeds.0" />
        </DialogBody>
        <DialogFooter>
          <CancelButton />
          <Button type="submit" disabled={add.isPending}>
            {t('shiftNeeds.form.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
