import type { TFunction } from 'i18next';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { isApiDown } from '@/lib/api/api';

export function toastApiError(t: TFunction, error: unknown) {
  if (isApiDown(error)) {
    return;
  }
  toast.error(apiErrorMessage(t, error));
}
