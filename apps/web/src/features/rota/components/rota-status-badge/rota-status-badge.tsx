import { rotaStatus, type Rota } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';

export function RotaStatusBadge({ status }: { status: Rota['status'] }) {
  const { t } = useTranslation();
  return (
    <Badge variant={status === rotaStatus.published ? 'default' : 'secondary'}>{t(`rota.status.${status}`)}</Badge>
  );
}
