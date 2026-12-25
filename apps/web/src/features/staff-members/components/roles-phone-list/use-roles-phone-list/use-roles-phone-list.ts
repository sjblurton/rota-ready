import type { Role } from '@rota-ready/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useState, type RefObject } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

type UseRolesPhoneListArguments = { venueId: string; footerButton: RefObject<HTMLButtonElement | null> };

export function useRolesPhoneList({ venueId, footerButton }: UseRolesPhoneListArguments) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const countStaff = useStaffCounts(venueId);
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
    countStaff,
    openedRole: opened.role,
    isOpen: opened.isOpen,
    open: opened.open,
    closeIfOpened: opened.closeIfOpened,
    changeOpen,
    leaveGuard,
    returnFocus,
    registerRow: focus.register,
    focusRow: focus.row,
  };
}

function useStaffCounts(venueId: string) {
  const { data: staffMembers } = useQuery(staffMembersQuery(venueId));

  return (roleId: string) =>
    staffMembers?.filter((staffMember) => staffMember.roles.some(({ id }) => id === roleId)).length;
}

type OpenedRole = { lastOpened: Role | null; isOpen: boolean };

function useOpenedRole(roles: Role[]) {
  const [{ lastOpened, isOpen }, setOpened] = useState<OpenedRole>({ lastOpened: null, isOpen: false });

  return {
    role: roles.find((role) => role.id === lastOpened?.id) ?? lastOpened,
    isOpen,
    open: (role: Role) => setOpened({ lastOpened: role, isOpen: true }),
    close: () => setOpened((current) => ({ ...current, isOpen: false })),
    closeIfOpened: (roleId: string) =>
      setOpened((current) => (current.lastOpened?.id === roleId ? { ...current, isOpen: false } : current)),
  };
}

function useRoleRowFocus(footerButton: RefObject<HTMLButtonElement | null>) {
  const rows = useElementReferences();

  return {
    register: rows.register,
    row: rows.focus,
    rowOrAddButton: (roleId: string | undefined) => {
      const isRowFocused = roleId !== undefined && rows.focus(roleId);
      if (!isRowFocused) {
        footerButton.current?.focus();
      }
    },
  };
}
