import type { Role } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState, type RefObject } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';
import { roleRowId } from '../role-row-id/role-row-id';

type UseRolesPhoneListArguments = { venueId: string; footerButton: RefObject<HTMLButtonElement | null> };

export function useRolesPhoneList({ venueId, footerButton }: UseRolesPhoneListArguments) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const opened = useOpenedRole(roles);
  const leaveGuard = useLeaveGuard({ onLeave: opened.close });
  const isSaving = useIsChangingRole(opened.role?.id ?? '');
  const focus = useRoleRowFocus(footerButton);

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen && !isSaving) {
      leaveGuard.requestLeave();
    }
  }

  function returnFocus(event: Event) {
    event.preventDefault();
    focus.rowOrAddButton(opened.role?.id);
  }

  return {
    roles,
    departments,
    openedRole: opened.role,
    isOpen: opened.isOpen,
    open: opened.open,
    close: opened.close,
    changeOpen,
    leaveGuard,
    returnFocus,
    rowIdPrefix: focus.rowIdPrefix,
    focusRow: focus.row,
  };
}

function useOpenedRole(roles: Role[]) {
  const [lastOpened, setLastOpened] = useState<Role | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  return {
    role: roles.find((role) => role.id === lastOpened?.id) ?? lastOpened,
    isOpen,
    open: (role: Role) => {
      setLastOpened(role);
      setIsOpen(true);
    },
    close: () => setIsOpen(false),
  };
}

function useRoleRowFocus(footerButton: RefObject<HTMLButtonElement | null>) {
  const rowIdPrefix = useId();

  function findRow(roleId: string) {
    return document.getElementById(roleRowId({ prefix: rowIdPrefix, roleId }));
  }

  return {
    rowIdPrefix,
    row: (roleId: string) => findRow(roleId)?.focus(),
    rowOrAddButton: (roleId: string | undefined) => {
      const row = roleId === undefined ? null : findRow(roleId);
      (row ?? footerButton.current)?.focus();
    },
  };
}
