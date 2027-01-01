import { shownShiftTimeParts, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type PhoneRemovedShiftProps = {
  rotaRef: RotaRef;
  shift: Pick<Shift, 'startsAt' | 'endsAt' | 'untilClose'>;
  times: string;
};

export function PhoneRemovedShift({ rotaRef, shift, times }: PhoneRemovedShiftProps) {
  const { t } = useTranslation();
  const { timeZone } = useRotaWeek(rotaRef);
  const { start, end } = shownShiftTimeParts(
    { startsAt: new Date(shift.startsAt), endsAt: new Date(shift.endsAt), untilClose: shift.untilClose },
    { timeZone, close: t('shiftTimes.close') },
  );
  return (
    <div
      role="img"
      aria-label={t('rota.phone.removedShift', { times })}
      className="@container flex min-h-13 w-full flex-1 flex-col items-center justify-center rounded-md border border-dashed border-muted-foreground text-xs text-muted-foreground line-through"
    >
      <span className="flex flex-col items-center text-shift-box">
        <span>{start}</span>
        <span>{end}</span>
      </span>
    </div>
  );
}
