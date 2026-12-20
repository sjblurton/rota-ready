import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { canConfirmAll, shiftsToConfirm } from '../shifts-to-confirm/shifts-to-confirm';

interface ConfirmWeekShiftsProps {
  weekShifts: StaffLinkShift[];
  weekHeadingId: string;
  isBusy: boolean;
  onConfirm: () => void;
}

export function ConfirmWeekShifts({ weekShifts, weekHeadingId, isBusy, onConfirm }: ConfirmWeekShiftsProps) {
  const { t } = useTranslation();

  if (!canConfirmAll(weekShifts)) return null;

  return (
    <Button
      size="lg"
      className="w-full sm:w-auto sm:self-start"
      aria-disabled={isBusy}
      aria-describedby={weekHeadingId}
      onClick={onConfirm}
    >
      {t('staffLink.page.confirmAll', { count: shiftsToConfirm(weekShifts).length })}
    </Button>
  );
}
