import { rotaStatus, type StaffMember } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { Button } from '@/shadcn/components/ui/button';
import { UserMinusIcon } from 'lucide-react';
import { useRemoveRow } from './remove-row-mutation/remove-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface RemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  layout?: 'computer' | 'phone' | 'phone-icon';
  beforeRemoving?: () => HTMLElement | null;
}

export function RemoveFromRotaButton({
  rotaRef,
  staffMember,
  layout = 'computer',
  beforeRemoving,
}: RemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { status, shifts } = useRotaWeek(rotaRef);
  const remove = useRemoveRow(rotaRef, staffMember.id);
  const shiftCount = shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id).length;
  const trigger = (props: ComponentProps<typeof Button>) =>
    layout === 'phone-icon' ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 shrink-0"
        aria-label={t('rota.removeRow.fromWeek', { name: staffMember.name })}
        {...props}
      >
        <UserMinusIcon aria-hidden="true" className="size-5" />
      </Button>
    ) : (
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

  function sayNotRemoved(error: unknown) {
    toastApiError(t, error);
  }

  function removeAtOnce() {
    beforeRemoving?.();
    void remove.mutateAsync().catch(sayNotRemoved);
  }

  if (shiftCount === 0) {
    return trigger({ disabled: remove.isPending, onClick: removeAtOnce });
  }

  function ask() {
    let nextFocus: HTMLElement | null = null;
    askToConfirm({
      actionKey: `remove-from-rota:${rotaRef.weekStart}:${staffMember.id}`,
      title: t('rota.removeRow.title', { name: staffMember.name, count: shiftCount }),
      consequence:
        status === rotaStatus.published
          ? t('rota.removeRow.descriptionPublished', { count: shiftCount })
          : t('rota.removeRow.description', { count: shiftCount }),
      confirmLabel: t('rota.removeRow.confirm'),
      isDestructive: true,
      onConfirm: () => {
        nextFocus = beforeRemoving?.() ?? null;
        return remove.mutateAsync();
      },
      focusIfOpenerGone: () => nextFocus,
    });
  }

  return trigger({ 'aria-haspopup': 'dialog', onClick: ask });
}
