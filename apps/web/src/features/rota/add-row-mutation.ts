import { rotaRowSchema, type RotaRow } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { addRowToRota, rowsPath, type RotaRef } from '@/features/rota/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPost } from '@/lib/api';

export function useAddRow(rotaRef: RotaRef, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (row: RotaRow) => apiPost(rowsPath(rotaRef), row, rotaRowSchema),
    onSuccess: ({ staffMemberId }) => {
      addRowToRota(queryClient, rotaRef, staffMemberId);
      onSuccess();
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}
