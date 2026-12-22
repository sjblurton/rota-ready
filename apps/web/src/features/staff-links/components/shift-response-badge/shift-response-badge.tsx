import type { ShiftResponse } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { shownResponse, type ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

const variants = {
  pending: 'outline',
  confirmed: 'outline',
  declined: 'destructive',
  noReply: 'secondary',
} as const satisfies Record<ShownResponse, string>;

const successClassName = 'border-success-border bg-success text-success-foreground';

interface ShiftResponseBadgeProps {
  response: ShiftResponse;
  started: boolean;
}

export function ShiftResponseBadge({ response, started }: ShiftResponseBadgeProps) {
  const { t } = useTranslation();
  const shown = shownResponse(response, started);
  return (
    <Badge variant={variants[shown]} className={shown === 'confirmed' ? successClassName : undefined}>
      {t(`shiftResponse.${shown}`)}
    </Badge>
  );
}
