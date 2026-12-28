import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

type CopyStaffLinkArguments = { token: string; name: string; onCopied?: () => void };

export function useCopyStaffLink() {
  const { t } = useTranslation();
  return async function copyStaffLink({ token, name, onCopied }: CopyStaffLinkArguments) {
    try {
      await navigator.clipboard.writeText(staffLinkUrl(token));
    } catch {
      toast.error(t('staffLink.copyFailed'));
      return;
    }
    toast.success(t('staffLink.copied', { name }));
    onCopied?.();
  };
}
