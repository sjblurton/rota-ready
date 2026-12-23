import { useTranslation } from 'react-i18next';
import { NewRoleDepartmentField } from '@/features/staff-members/components/new-role-department-field/new-role-department-field';
import { NewRoleNameField } from '@/features/staff-members/components/new-role-name-field/new-role-name-field';
import { useAddRoleForm } from '@/features/staff-members/hooks/use-add-role-form/use-add-role-form';
import { Button } from '@/shadcn/components/ui/button';

export function AddRoleRow({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const add = useAddRoleForm(venueId, { onAdded: ({ clearName }) => clearName() });

  return (
    <form noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start" onSubmit={add.submit}>
      {add.doesPickDepartment && (
        <div className="sm:w-48 sm:flex-none">
          <NewRoleDepartmentField
            field={add.register('departmentId')}
            departments={add.departments}
            isFull={add.isFull}
          />
        </div>
      )}
      <NewRoleNameField field={add.register('name')} error={add.nameError} isFull={add.isFull}>
        <Button type="submit" variant="outline" disabled={add.isAddDisabled}>
          {t('roles.manage.addSubmit')}
        </Button>
      </NewRoleNameField>
    </form>
  );
}
