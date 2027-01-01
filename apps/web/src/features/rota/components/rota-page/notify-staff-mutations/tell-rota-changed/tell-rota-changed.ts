import type { Shift, StaffMember } from '@rota-ready/shared';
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

  function shiftText(shift: Shift, staff?: StaffMember[]) {
    return t('rota.rotaChanged.shift', { name: nameOf(shift, staff), when: whenOf(shift) });
  }

  return (change: RotaChange, staffWhenSeen: StaffMember[] | undefined) => {
    if (change.kind === rotaChangeKind.added) {
      return t('rota.rotaChanged.added', { shift: shiftText(change.now) });
    }
    if (change.kind === rotaChangeKind.deleted) {
      return t('rota.rotaChanged.deleted', { shift: shiftText(change.seen, staffWhenSeen) });
    }
    const changes = changeLines(change, staffWhenSeen);
    if (changes.length === 0) {
      return t('rota.rotaChanged.savedAgain', { shift: shiftText(change.seen, staffWhenSeen) });
    }
    return t('rota.rotaChanged.changed', {
      shift: hasMoved(change) ? nameOf(change.seen, staffWhenSeen) : shiftText(change.seen, staffWhenSeen),
      changes: changes.join('; '),
    });
  };
}

export function useTellRotaChanged(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const changeLine = useRotaChangeLine(rotaRef);

  return ({ shifts: seen, see, focusAfter }: SeenRota) => {
    const staffWhenSeen = queryClient.getQueryData(staffMembersQuery(rotaRef.venueId).queryKey);
    return Promise.all([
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
          lines: rotaChanges({ seen, now }).map((change) => changeLine(change, staffWhenSeen)),
          confirmLabel: t('rota.rotaChanged.ok'),
          kind: 'notice',
          onOk: () => undefined,
          focusInsteadOfOpener: focusAfter,
        });
      })
      .catch(() => {
        toast.error(t('rota.rotaChanged.notLoaded'));
      });
  };
}
