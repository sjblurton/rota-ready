import { useRef } from 'react';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';

export function useFocusAfterRemoval() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLElement | null>(null);

  function rememberWhereFocusGoes() {
    const trigger = triggerRef.current;
    const table = trigger?.closest('table');
    const names = [...(table?.querySelectorAll<HTMLElement>(`button[id^="${CSS.escape(rotaRowNameId(''))}"]`) ?? [])];
    const index = trigger ? names.indexOf(trigger) : -1;
    target.current = names[index + 1] ?? names[index - 1] ?? table ?? null;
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

  return { triggerRef, rememberWhereFocusGoes, moveFocusAfterClosing };
}
