import type { Role } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useIsRoleListFull } from '@/features/staff-members/hooks/use-is-role-list-full/use-is-role-list-full';

export function useAddRoleDialog(venueId: string, { onFull }: { onFull: (addedRoleId: string) => void }) {
  const isFull = useIsRoleListFull(venueId);
  const [open, setOpen] = useState(false);
  const addedRoleId = useRef<string>(undefined);

  return {
    isFull,
    open,
    setOpen,
    close: () => setOpen(false),
    finish: (role: Role) => {
      addedRoleId.current = role.id;
      setOpen(false);
    },
    moveFocusIfFull: (event: Event) => {
      if (!isFull || !addedRoleId.current) {
        return;
      }
      event.preventDefault();
      onFull(addedRoleId.current);
    },
  };
}
