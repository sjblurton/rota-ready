import { useRef } from 'react';
import { rotaRowNameId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { neighbourOf } from '@/lib/neighbour-of/neighbour-of';

type UseFocusAfterRemovalArguments = { rotaRef: RotaRef; staffMemberId: string };

export function useFocusAfterRemoval({ rotaRef, staffMemberId }: UseFocusAfterRemovalArguments) {
  const { rows } = useRotaWeek(rotaRef);
  const focusTargets = useRotaFocusTargets();
  const target = useRef<HTMLElement | null>(null);

  function rememberWhereFocusGoes() {
    const table = focusTargets.find(rotaRowNameId(staffMemberId))?.closest('table');
    const neighbour = neighbourOf(rows, staffMemberId);
    const neighbourName = neighbour && focusTargets.find(rotaRowNameId(neighbour.id));
    target.current = neighbourName ?? table ?? null;
    return target.current;
  }

  function moveFocusAfterClosing(event: Event) {
    if (!target.current) {
      return;
    }
    event.preventDefault();
    target.current.focus();
    target.current = null;
  }

  const triggerRef = focusTargets.register(rotaRowNameId(staffMemberId));

  return { triggerRef, rememberWhereFocusGoes, moveFocusAfterClosing };
}
