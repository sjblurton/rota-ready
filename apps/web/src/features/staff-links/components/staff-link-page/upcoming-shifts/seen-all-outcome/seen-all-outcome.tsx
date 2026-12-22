import { useTranslation } from 'react-i18next';
import { useOutcomeMessage } from './use-outcome-message';
import type { SeenAllOutcome as Outcome } from '../use-seen-all/use-seen-all';

interface SeenAllOutcomeProps {
  isMarking: boolean;
  outcome: Outcome | null;
  stillUnseenCount: number;
}

export function SeenAllOutcome({ isMarking, outcome, stillUnseenCount }: SeenAllOutcomeProps) {
  const { t } = useTranslation();
  const message = useOutcomeMessage({ outcome, stillUnseenCount });

  return (
    <>
      {isMarking && (
        <p role="status" className="sr-only">
          {t('staffLink.page.markingSeen')}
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
          {message}
        </p>
      )}
    </>
  );
}
