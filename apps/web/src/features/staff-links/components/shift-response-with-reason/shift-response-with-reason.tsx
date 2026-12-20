import type { ShiftResponse } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';

interface ShiftResponseWithReasonProps {
  response: ShiftResponse;
  started: boolean;
  declineReason: string | null;
}

export function ShiftResponseWithReason({ response, started, declineReason }: ShiftResponseWithReasonProps) {
  const { t } = useTranslation();
  if (!declineReason) {
    return <ShiftResponseBadge response={response} started={started} />;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-auto p-0"
          aria-label={t('shiftResponse.showReason', { response: t(`shiftResponse.${response}`) })}
        >
          <ShiftResponseBadge response={response} started={started} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-72">{declineReason}</PopoverContent>
    </Popover>
  );
}
