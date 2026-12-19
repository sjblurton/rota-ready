import type { Feature } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { useShowsPaidExtra } from './use-shows-paid-extra/use-shows-paid-extra';

type PaidExtraBadgeProps = { loggedIn: boolean; feature: Feature };

export function PaidExtraBadge({ loggedIn, feature }: PaidExtraBadgeProps) {
  const { t } = useTranslation();
  const shown = useShowsPaidExtra(loggedIn, feature);
  if (!shown) return null;
  return <Badge variant="secondary">{t('help.paidExtra')}</Badge>;
}
