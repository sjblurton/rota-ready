import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { shownResponse, type ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

const variants = {
  pending: 'outline',
  confirmed: 'outline',
  needsCover: 'destructive',
  noReply: 'secondary',
} as const satisfies Record<ShownResponse, string>;

const successClassName = 'border-success-border bg-success text-success-foreground';

interface ShiftResponseBadgeProps {
  shift: Pick<Shift, 'response' | 'started' | 'coverRequest'>;
  isOwnShift?: boolean;
}

export function ShiftResponseBadge({ shift, isOwnShift }: ShiftResponseBadgeProps) {
  const { t } = useTranslation();
  const shown = shownResponse(shift);
  return (
    <Badge variant={variants[shown]} className={shown === 'confirmed' ? successClassName : undefined}>
      {shown === 'needsCover' && isOwnShift ? t('staffLink.page.askedForCover') : t(`shiftResponse.${shown}`)}
    </Badge>
  );
}
