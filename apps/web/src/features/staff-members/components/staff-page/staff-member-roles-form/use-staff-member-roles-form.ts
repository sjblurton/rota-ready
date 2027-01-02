import type { StaffMember, StaffMemberRoles } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { rolesPart } from './roles-part/roles-part';
import { useRoleChoice } from './use-role-choice';

type UseStaffMemberRolesFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberRolesForm({ venueId, staffMember, onDone }: UseStaffMemberRolesFormArguments) {
  const { t } = useTranslation();
  const choice = useRoleChoice(venueId, staffMember);
  const { form, roles } = choice;
  const { save, isSaving } = useSaveStaffMemberPart({
    venueId,
    staffMember,
    part: rolesPart,
    form,
    onDone,
    onFailure: (error) => toastApiError(t, error),
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'roleIds');

  function saveRoles(chosen: StaffMemberRoles) {
    save({ ...chosen, shownRoleIds: roles.map((role) => role.id) });
  }

  return { ...choice, saveRoles, isSaving, unsavedChangesRef };
}
