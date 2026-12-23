import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { MergeRoleField } from '@/features/staff-members/components/merge-role-field/merge-role-field';
import { useMergeRoleForm } from '@/features/staff-members/hooks/use-merge-role-form/use-merge-role-form';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { Button } from '@/shadcn/components/ui/button';

type MergeRoleFormProps = { venueId: string; role: Role; others: Role[]; onDone: () => void };

export function MergeRoleForm({ venueId, role, others, onDone }: MergeRoleFormProps) {
  const { t } = useTranslation();
  const merge = useMergeRoleForm({ venueId, roleId: role.id }, { onMerged: onDone });

  useFocusOnMount(merge.setFocus, 'intoRoleId');

  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={merge.submit}>
      <MergeRoleField role={role} others={others} field={merge.register('intoRoleId')} error={merge.intoError} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="submit" disabled={merge.isChanging}>
          {t('roles.manage.mergeSubmit')}
        </Button>
      </div>
    </form>
  );
}
