import { rotaRowSchema, type StaffMemberRole } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { addRowToRota, rowsPath, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { addRoleToStaffMember } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPost } from '@/lib/api/api';

interface RowToAdd {
  staffMemberId: string;
  newRole?: StaffMemberRole;
}

export function useAddRow(rotaRef: RotaRef, { onSuccess }: { onSuccess?: () => void } = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ staffMemberId, newRole }: RowToAdd) =>
      apiPost(rowsPath(rotaRef), { staffMemberId, ...(newRole && { roleId: newRole.id }) }, rotaRowSchema),
    onSuccess: ({ staffMemberId }, { newRole }) => {
      addRowToRota(queryClient, rotaRef, staffMemberId);
      if (newRole) addRoleToStaffMember(queryClient, rotaRef.venueId, staffMemberId, newRole);
      onSuccess?.();
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}
