import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';
import { shownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

interface ShiftResponseWithReasonProps {
  shift: Pick<Shift, 'response' | 'started' | 'coverRequest'>;
}

export function ShiftResponseWithReason({ shift }: ShiftResponseWithReasonProps) {
  const { t } = useTranslation();
  const reason = shift.coverRequest?.reason;
  if (!reason) {
    return <ShiftResponseBadge shift={shift} />;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-auto p-0"
          aria-label={t('shiftResponse.showReason', { response: t(`shiftResponse.${shownResponse(shift)}`) })}
        >
          <ShiftResponseBadge shift={shift} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-72">{reason}</PopoverContent>
    </Popover>
  );
}
