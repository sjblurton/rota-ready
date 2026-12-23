import type { Manager } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { neighbourOf } from './neighbour-of/neighbour-of';

function useOpenedManager(managers: Manager[]) {
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const opened = managers.find((manager) => manager.id === openedId);

  function show(managerId: string) {
    setOpenedId(managerId);
    setIsOpen(true);
  }

  return { opened, isOpen: isOpen && opened !== undefined, setIsOpen, show };
}

function useFocusAfterClose() {
  const list = useRef<HTMLDivElement>(null);
  const target = useRef<string | null>(null);
  const rowIdPrefix = useId();

  function rowId(managerId: string) {
    return `${rowIdPrefix}-${managerId}`;
  }

  function aimAt(managerId: string | null) {
    target.current = managerId;
  }

  function focusTarget() {
    const row = document.getElementById(rowId(target.current ?? ''));
    return row ?? list.current;
  }

  function returnFocus(event: Event) {
    event.preventDefault();
    focusTarget()?.focus();
  }

  return { list, rowId, aimAt, focusTarget, returnFocus };
}

export function useManagerPage(venueId: string) {
  const { data: managers } = useSuspenseQuery(managersQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { opened, isOpen, setIsOpen, show } = useOpenedManager(managers);
  const { list, rowId, aimAt, focusTarget, returnFocus } = useFocusAfterClose();
  const shownId = useRef<string | null>(null);

  function open(managerId: string) {
    shownId.current = managerId;
    aimAt(managerId);
    show(managerId);
  }

  function closeAfterRemoving(removedId: string) {
    if (shownId.current !== removedId) {
      return;
    }
    aimAt(neighbourOf(managers, removedId)?.id ?? null);
    setIsOpen(false);
  }

  return {
    managers,
    departments,
    opened,
    isOpen,
    setIsOpen,
    open,
    closeAfterRemoving,
    list,
    rowId,
    focusTarget,
    returnFocus,
  };
}
