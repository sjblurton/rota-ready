import { ROLE_LIMIT, type Role } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

type UseAddRoleDialogArguments = { onFull: (addedRoleId: string) => void; onAdded?: (role: Role) => void };

export function useAddRoleDialog(venueId: string, { onFull, onAdded }: UseAddRoleDialogArguments) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const isFull = roles.length >= ROLE_LIMIT;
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
      onAdded?.(role);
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
