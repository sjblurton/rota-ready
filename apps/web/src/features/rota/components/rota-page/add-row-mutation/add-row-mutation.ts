import { rotaRowSchema, type StaffMemberRole } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  addRowToRota,
  refetchRotaAfterShiftsChange,
  rowsPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { addRoleToStaffMember } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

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
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      if (newRole) {
        addRoleToStaffMember(queryClient, { venueId: rotaRef.venueId, staffMemberId, role: newRole });
      }
      onSuccess?.();
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
