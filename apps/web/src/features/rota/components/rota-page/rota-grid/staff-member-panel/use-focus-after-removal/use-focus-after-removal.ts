import { useRef } from 'react';

export function useFocusAfterRemoval() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLElement | null>(null);

  function rememberWhereFocusGoes() {
    const row = triggerRef.current?.closest('tbody');
    const neighbour = row?.nextElementSibling ?? row?.previousElementSibling;
    target.current =
      neighbour?.querySelector<HTMLElement>('button[id]') ?? triggerRef.current?.closest('table') ?? null;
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
