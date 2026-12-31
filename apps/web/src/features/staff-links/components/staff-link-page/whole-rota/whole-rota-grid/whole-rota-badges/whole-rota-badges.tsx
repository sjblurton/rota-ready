import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';

interface WholeRotaBadgesProps {
  role: string | null;
  isOwn: boolean;
}

export function WholeRotaBadges({ role, isOwn }: WholeRotaBadgesProps) {
  const { t } = useTranslation();

  return (
    <>
      {isOwn && <Badge>{t('staffLink.wholeRota.you')}</Badge>}
      {role && <span className="text-sm text-muted-foreground">{role}</span>}
    </>
  );
}
