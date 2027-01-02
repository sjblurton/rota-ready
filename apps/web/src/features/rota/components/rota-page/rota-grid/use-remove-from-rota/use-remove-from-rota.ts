import { apiErrorCode, rotaStatus, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useTellRotaChanged } from '@/features/rota/components/rota-page/tell-rota-changed/tell-rota-changed';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useRemoveRow } from './remove-row-mutation/remove-row-mutation';

export function useRemoveFromRota(
  rotaRef: RotaRef,
  staffMember: StaffMember,
  beforeRemoving?: () => HTMLElement | null,
) {
  const { t } = useTranslation();
  const { status, shifts, knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const { remove, isRemoving } = useRemoveRow(rotaRef, staffMember.id);
  const shiftCount = shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id).length;
  const tellRotaChanged = useTellRotaChanged(rotaRef, 'remove');

  function removeHavingSeen(focusIfOpenerGone?: () => HTMLElement | null) {
    return remove.mutateAsync(shifts).catch((error: unknown) => {
      if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
        throw error;
      }
      return tellRotaChanged({
        seen: shifts,
        staffWhenSeen: staffMembers,
        ...(focusIfOpenerGone && { focusIfOpenerGone }),
      });
    });
  }

  function sayNotRemoved(error: unknown) {
    toastApiError(t, error);
  }

  function removeAtOnce() {
    const pressed = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const nextFocus = beforeRemoving?.() ?? pressed;
    void removeHavingSeen(() => nextFocus).catch(sayNotRemoved);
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
      kind: 'destructive',
      onConfirm: () => {
        nextFocus = beforeRemoving?.() ?? null;
        return removeHavingSeen(() => nextFocus);
      },
      focusIfOpenerGone: () => nextFocus,
    });
  }

  if (shiftCount === 0) {
    return { onClick: removeAtOnce, isPending: isRemoving, popup: undefined };
  }

  return { onClick: ask, isPending: false, popup: 'dialog' as const };
}
