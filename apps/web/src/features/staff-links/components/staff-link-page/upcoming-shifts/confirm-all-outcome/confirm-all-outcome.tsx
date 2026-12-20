import { useTranslation } from 'react-i18next';
import { formatLocalDate } from '@rota-ready/shared';
import { useOutcomeMessage } from './use-outcome-message';
import type { ConfirmAllOutcome as Outcome } from '../use-confirm-weeks/use-confirm-weeks';

interface ConfirmAllOutcomeProps {
  isConfirming: boolean;
  outcome: Outcome | null;
  stillPendingCount: number;
}

export function ConfirmAllOutcome({ isConfirming, outcome, stillPendingCount }: ConfirmAllOutcomeProps) {
  const { t } = useTranslation();
  const message = useOutcomeMessage({ outcome, stillPendingCount });

  return (
    <>
      {isConfirming && (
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
          {t('staffLink.page.weekOf', { date: formatLocalDate(outcome.weekStart, { withYear: true }) })}: {message}
        </p>
      )}
    </>
  );
}
