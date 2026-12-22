import { rotaStatus, type StaffMember } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useRemoveRow } from './remove-row-mutation/remove-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface RemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  layout?: 'computer' | 'phone';
}

export function RemoveFromRotaButton({ rotaRef, staffMember, layout = 'computer' }: RemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { status, shifts } = useRotaWeek(rotaRef);
  const remove = useRemoveRow(rotaRef, staffMember.id);
  const shiftCount = shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id).length;
  const trigger = (props: ComponentProps<typeof Button>) => (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className={layout === 'phone' ? 'min-h-11 px-3' : '-ml-2'}
      aria-label={t('rota.removeRow.label', { name: staffMember.name })}
      {...props}
    >
      {t('rota.removeRow.button')}
    </Button>
  );

  if (shiftCount === 0) {
    return trigger({ disabled: remove.isPending, onClick: () => remove.mutate() });
  }

  return (
    <ConfirmDialog
      trigger={trigger({})}
      title={t('rota.removeRow.title', { name: staffMember.name, count: shiftCount })}
      description={
        status === rotaStatus.published
          ? t('rota.removeRow.descriptionPublished', { count: shiftCount })
          : t('rota.removeRow.description', { count: shiftCount })
      }
      cancelLabel={t('rota.removeRow.cancel')}
      confirmLabel={t('rota.removeRow.confirm')}
      isDestructive
      isConfirmDisabled={remove.isPending}
      onConfirm={() => remove.mutate()}
    />
  );
}
