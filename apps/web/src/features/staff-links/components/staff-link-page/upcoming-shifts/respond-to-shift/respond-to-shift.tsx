import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useIsMarkingSeen } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { MarkSeenButton } from './mark-seen-button/mark-seen-button';
import { DeclineShiftDialog } from './decline-shift-dialog/decline-shift-dialog';

interface RespondToShiftProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function RespondToShift({ token, shift, day, times }: RespondToShiftProps) {
  const { t } = useTranslation();
  const isMarkingSeen = useIsMarkingSeen(token);

  if (shift.started) {
    return <p className="text-sm text-muted-foreground">{t('staffLink.page.started')}</p>;
  }

  return (
    <fieldset disabled={isMarkingSeen} className="m-0 flex min-w-0 gap-2 border-0 p-0">
      {shift.response === shiftResponse.declined && <MarkSeenButton token={token} shift={shift} day={day} />}
      <DeclineShiftDialog token={token} shift={shift} day={day} times={times} />
    </fieldset>
  );
}
