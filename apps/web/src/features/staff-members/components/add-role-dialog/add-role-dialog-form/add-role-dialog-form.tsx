import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { NewRoleDepartmentField } from '@/features/staff-members/components/new-role-department-field/new-role-department-field';
import { NewRoleNameField } from '@/features/staff-members/components/new-role-name-field/new-role-name-field';
import { useAddRoleForm } from '@/features/staff-members/hooks/use-add-role-form/use-add-role-form';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { Button } from '@/shadcn/components/ui/button';
import { FieldGroup } from '@/shadcn/components/ui/field';

type AddRoleDialogFormProps = { venueId: string; onAdded: (role: Role) => void };

export function AddRoleDialogForm({ venueId, onAdded }: AddRoleDialogFormProps) {
  const { t } = useTranslation();
  const add = useAddRoleForm(venueId, { onAdded: ({ role }) => onAdded(role) });

  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: add.isAdding });

  useFocusOnMount(add.setFocus, 'name');

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.stopPropagation();
        add.submit(event);
      }}
    >
      <DialogBody>
        <FieldGroup>
          <NewRoleNameField field={add.register('name')} error={add.nameError} isFull={add.isFull} />
          {add.doesPickDepartment && (
            <NewRoleDepartmentField
              field={add.register('departmentId')}
              departments={add.departments}
              isFull={add.isFull}
            />
          )}
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" disabled={add.isAddDisabled}>
          {t('roles.manage.addSubmit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
