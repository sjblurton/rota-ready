import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { MergeRoleField } from '@/features/staff-members/components/merge-role-field/merge-role-field';
import { useMergeRoleForm } from '@/features/staff-members/hooks/use-merge-role-form/use-merge-role-form';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { Button } from '@/shadcn/components/ui/button';

type MergeRolePageFormProps = { venueId: string; role: Role; others: Role[]; onDone: () => void };

export function MergeRolePageForm({ venueId, role, others, onDone }: MergeRolePageFormProps) {
  const { t } = useTranslation();
  const merge = useMergeRoleForm({ venueId, roleId: role.id }, { onMerged: onDone });
  const formRef = useUnsavedChangesRef(merge.isDirty);

  return (
    <form ref={formRef} noValidate className="flex flex-col gap-3" onSubmit={merge.submit}>
      <MergeRoleField role={role} others={others} field={merge.register('intoRoleId')} error={merge.intoError} />
      <div className="flex justify-end">
        <Button type="submit" className="max-lg:min-h-11" disabled={merge.isChanging}>
          {t('roles.manage.mergeSubmit')}
        </Button>
      </div>
    </form>
  );
}
