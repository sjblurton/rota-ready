import type { StaffMember, StaffMemberRoles } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { rolesPart } from './roles-part/roles-part';
import { useRoleChoice } from './use-role-choice';

type UseStaffMemberRolesFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberRolesForm({ venueId, staffMember, onDone }: UseStaffMemberRolesFormArguments) {
  const choice = useRoleChoice(venueId, staffMember);
  const { form, roles } = choice;
  const queryClient = useQueryClient();
  const activeRoleIds = () => (queryClient.getQueryData(rolesQuery(venueId).queryKey) ?? roles).map((role) => role.id);
  const { save, isSaving } = useSaveStaffMemberPart({
    venueId,
    staffMember,
    part: rolesPart(activeRoleIds),
    form,
    onDone,
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'roleIds');

  function saveRoles(chosen: StaffMemberRoles) {
    save({ ...chosen, shownRoleIds: roles.map((role) => role.id) });
  }

  return { ...choice, saveRoles, isSaving, unsavedChangesRef };
}
