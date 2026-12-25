import type { Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { MergeRoleField } from '@/features/staff-members/components/merge-role-field/merge-role-field';
import { useMergeRoleForm } from '@/features/staff-members/hooks/use-merge-role-form/use-merge-role-form';
import { Button } from '@/shadcn/components/ui/button';

type MergeRolePageFormProps = { venueId: string; role: Role; others: Role[]; onMerged: () => void };

export function MergeRolePageForm({ venueId, role, others, onMerged }: MergeRolePageFormProps) {
  const { t } = useTranslation();
  const merge = useMergeRoleForm({ venueId, role, others, onMerged });

  return (
    <form noValidate onSubmit={merge.submit}>
      <DialogBody>
        <MergeRoleField role={role} others={others} field={merge.register('intoRoleId')} error={merge.intoError} />
      </DialogBody>
      <DialogFooter>
        <Button type="submit" disabled={merge.isChanging}>
          {t('roles.manage.mergeSubmit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
