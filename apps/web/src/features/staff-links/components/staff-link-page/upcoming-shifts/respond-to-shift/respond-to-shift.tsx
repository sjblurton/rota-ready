import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  useIsConfirmingAll,
  useRespondToShift,
} from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { DeclineShiftDialog } from './decline-shift-dialog/decline-shift-dialog';

interface RespondToShiftProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function RespondToShift({ token, shift, day, times }: RespondToShiftProps) {
  const { t } = useTranslation();
  const confirm = useRespondToShift(token, shift);
  const isConfirmingAll = useIsConfirmingAll(token);

  if (shift.started) {
    return <p className="text-sm text-muted-foreground">{t('staffLink.page.started')}</p>;
  }

  return (
    <fieldset disabled={isConfirmingAll} className="m-0 flex min-w-0 gap-2 border-0 p-0">
      {shift.response !== shiftResponse.confirmed && (
        <Button
          size="sm"
          disabled={confirm.isPending}
          aria-label={t('staffLink.page.confirmLabel', { day })}
          onClick={() => confirm.mutate({ response: shiftResponse.confirmed })}
        >
          {t('staffLink.page.confirm')}
        </Button>
      )}
      <DeclineShiftDialog token={token} shift={shift} day={day} times={times} />
    </fieldset>
  );
}
