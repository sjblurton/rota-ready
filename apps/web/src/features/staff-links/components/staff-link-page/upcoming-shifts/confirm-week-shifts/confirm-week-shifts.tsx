import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { canConfirmAll, shiftsToConfirm } from '../shifts-to-confirm/shifts-to-confirm';

interface ConfirmWeekShiftsProps {
  weekShifts: StaffLinkShift[];
  weekHeadingId: string;
  isBusy: boolean;
  confirmingShiftIds: string[];
  onConfirm: () => void;
}

export function ConfirmWeekShifts({
  weekShifts,
  weekHeadingId,
  isBusy,
  confirmingShiftIds,
  onConfirm,
}: ConfirmWeekShiftsProps) {
  const { t } = useTranslation();

  if (!canConfirmAll(weekShifts)) {
    return null;
  }

  const isConfirming = weekShifts.some(({ id }) => confirmingShiftIds.includes(id));

  return (
    <Button
      size="lg"
      className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50 sm:w-auto sm:self-start"
      aria-disabled={isBusy}
      aria-describedby={weekHeadingId}
      onClick={onConfirm}
    >
      {isConfirming
        ? t('staffLink.page.confirmingAll')
        : t('staffLink.page.confirmAll', { count: shiftsToConfirm(weekShifts).length })}
    </Button>
  );
}
