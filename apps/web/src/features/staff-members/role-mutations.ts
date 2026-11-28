import { roleSchema, type NewRole, type Role } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { addToRoles, rolesPath } from '@/features/staff-members/role-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPost } from '@/lib/api';

export function useAddRole(venueId: string, { onSuccess }: { onSuccess: (role: Role) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newRole: NewRole) => apiPost(rolesPath(venueId), newRole, roleSchema),
    onSuccess: (role) => {
      addToRoles(queryClient, venueId, role);
      onSuccess(role);
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
  });
}
