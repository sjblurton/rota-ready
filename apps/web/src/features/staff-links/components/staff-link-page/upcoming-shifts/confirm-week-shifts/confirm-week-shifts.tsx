import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useConfirmWeekShifts } from './use-confirm-week-shifts';

interface ConfirmWeekShiftsProps {
  token: string;
  weekShifts: StaffLinkShift[];
  weekLabel: string;
}

export function ConfirmWeekShifts({ token, weekShifts, weekLabel }: ConfirmWeekShiftsProps) {
  const { t } = useTranslation();
  const { count, canConfirmAll, isPending, outcome, confirmAll } = useConfirmWeekShifts(token, weekShifts);

  return (
    <>
      {canConfirmAll && (
        <Button
          size="lg"
          className="w-full sm:w-auto sm:self-start"
          disabled={isPending}
          aria-label={t('staffLink.page.confirmAllLabel', { count, date: weekLabel })}
          onClick={confirmAll}
        >
          {t('staffLink.page.confirmAll', { count })}
        </Button>
      )}
      {outcome && (
        <p
          key={outcome.answers}
          role="status"
          tabIndex={-1}
          ref={(element) => element?.focus()}
          className="text-sm outline-none"
        >
          {t('staffLink.page.confirmedCount', { count: outcome.confirmedCount })}
          {count > 0 && ` ${t('staffLink.page.stillPending', { count })}`}
        </p>
      )}
    </>
  );
}
