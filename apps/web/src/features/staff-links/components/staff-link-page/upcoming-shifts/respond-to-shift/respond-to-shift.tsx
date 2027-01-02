import type { StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useIsMarkingSeen } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import type { AskedAbout } from '../ask-for-cover-dialog/ask-for-cover-dialog';
import { AskForCoverButton } from './ask-for-cover-button/ask-for-cover-button';
import { CanWorkItButton } from './can-work-it-button/can-work-it-button';
import { useFocusAfterAnswer } from './use-focus-after-answer/use-focus-after-answer';

interface RespondToShiftProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
  onAsk: (about: AskedAbout) => void;
  focusIfShiftGone: () => void;
}

export function RespondToShift({ token, shift, day, times, onAsk, focusIfShiftGone }: RespondToShiftProps) {
  const { t } = useTranslation();
  const isMarkingSeen = useIsMarkingSeen(token);
  const { focusWhatComesNext, takeFocus, takeFocusOnCard } = useFocusAfterAnswer();

  if (shift.started) {
    return (
      <p ref={takeFocusOnCard} className="text-sm text-muted-foreground">
        {t('staffLink.page.started')}
      </p>
    );
  }

  return (
    <fieldset disabled={isMarkingSeen} className="m-0 flex min-w-0 gap-2 border-0 p-0">
      {shift.coverRequest ? (
        <CanWorkItButton
          token={token}
          shift={shift}
          day={day}
          buttonRef={takeFocus}
          onAnswered={focusWhatComesNext}
          onShiftRemoved={focusIfShiftGone}
        />
      ) : (
        <AskForCoverButton
          day={day}
          buttonRef={takeFocus}
          onAsk={(openedBy) =>
            onAsk({
              shift,
              day,
              times,
              openedBy,
              card: openedBy.closest<HTMLElement>('[role="listitem"]'),
              onAnswered: focusWhatComesNext,
            })
          }
        />
      )}
    </fieldset>
  );
}
