import type { Shift } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useShiftChangeLines } from '@/features/rota/components/rota-page/use-shift-change-lines/use-shift-change-lines';
import { forgetOtherRotas, rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { rotaChangeKind, rotaChanges, type RotaChange } from './rota-changes/rota-changes';

export interface SeenRota {
  shifts: Shift[];
  see: (shifts: Shift[]) => void;
  focusAfter: () => HTMLElement | null;
}

type HasMovedArguments = { seen: Shift; now: Shift };

function hasMoved({ seen, now }: HasMovedArguments) {
  return seen.startsAt !== now.startsAt || seen.endsAt !== now.endsAt || seen.untilClose !== now.untilClose;
}

function useRotaChangeLine(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const { nameOf, whenOf, changeLines } = useShiftChangeLines(rotaRef);

  function shiftText(shift: Shift) {
    return t('rota.rotaChanged.shift', { name: nameOf(shift), when: whenOf(shift) });
  }

  return (change: RotaChange) => {
    if (change.kind === rotaChangeKind.added) {
      return t('rota.rotaChanged.added', { shift: shiftText(change.now) });
    }
    if (change.kind === rotaChangeKind.deleted) {
      return t('rota.rotaChanged.deleted', { shift: shiftText(change.seen) });
    }
    const changes = changeLines(change);
    if (changes.length === 0) {
      return t('rota.rotaChanged.savedAgain', { shift: shiftText(change.seen) });
    }
    return t('rota.rotaChanged.changed', {
      shift: hasMoved(change) ? nameOf(change.seen) : shiftText(change.seen),
      changes: changes.join('; '),
    });
  };
}

export function useTellRotaChanged(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const changeLine = useRotaChangeLine(rotaRef);

  return ({ shifts: seen, see, focusAfter }: SeenRota) =>
    Promise.all([
      queryClient.query({ ...rotaQuery(rotaRef), staleTime: 0 }),
      queryClient.query({ ...staffMembersQuery(rotaRef.venueId), staleTime: 0 }),
    ])
      .then(([{ shifts: now }]) => {
        forgetOtherRotas(queryClient, rotaRef);
        see(now);
        askToConfirm({
          actionKey: `rota-changed:${rotaRef.departmentId}:${rotaRef.weekStart}`,
          title: t('rota.rotaChanged.title'),
          consequence: t('rota.rotaChanged.notPublished'),
          lines: rotaChanges({ seen, now }).map(changeLine),
          confirmLabel: t('rota.rotaChanged.ok'),
          kind: 'notice',
          onOk: () => undefined,
          focusInsteadOfOpener: focusAfter,
        });
      })
      .catch(() => {
        toast.error(t('rota.rotaChanged.notLoaded'));
      });
}
