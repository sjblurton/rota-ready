import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useConfirmWeekShifts } from './use-confirm-week-shifts';

interface ConfirmWeekShiftsProps {
  token: string;
  weekShifts: StaffLinkShift[];
  weekHeadingId: string;
}

export function ConfirmWeekShifts({ token, weekShifts, weekHeadingId }: ConfirmWeekShiftsProps) {
  const { t } = useTranslation();
  const { count, canConfirmAll, isPending, outcome, confirmAll } = useConfirmWeekShifts(token, weekShifts);

  return (
    <>
      {canConfirmAll && (
        <Button
          size="lg"
          className="w-full sm:w-auto sm:self-start"
          aria-disabled={isPending}
          aria-describedby={weekHeadingId}
          onClick={confirmAll}
        >
          {t('staffLink.page.confirmAll', { count })}
        </Button>
      )}
      {isPending && (
        <p role="status" className="text-sm">
          {t('staffLink.page.confirmingAll')}
        </p>
      )}
      {outcome && (
        <p
          key={outcome.answers}
          role="status"
          tabIndex={-1}
          ref={(element) => element?.focus()}
          className="text-sm outline-none"
        >
          {outcome.refreshed ? (
            <>
              {t('staffLink.page.confirmedCount', { count: outcome.confirmedCount })}
              {count > 0 && ` ${t('staffLink.page.stillPending', { count })}`}
              {outcome.newTimesCount > 0 && ` ${t('staffLink.page.timesChanged', { count: outcome.newTimesCount })}`}
            </>
          ) : (
            t('staffLink.page.confirmedReload')
          )}
        </p>
      )}
    </>
  );
}
