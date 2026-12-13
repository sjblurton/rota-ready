import { useTranslation } from 'react-i18next';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';

export function RestBadge({ describedBy }: { describedBy?: string }) {
  const { t } = useTranslation();
  return <WarningBadge label={t('rota.restWarning.badge')} describedBy={describedBy} />;
}
