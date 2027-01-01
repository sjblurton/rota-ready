import { firstNameOf, type StaffMember } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { KeepsItsHeight } from '@/features/rota/components/rota-page/rota-grid/keeps-its-height/keeps-its-height';
import type { QuickTime } from './quick-times-of/quick-times-of';
import { useRecentShiftTimes } from './use-recent-shift-times';

interface RecentShiftTimesProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  closeOfShiftDepartment: CloseOfShiftDepartment;
}

export function RecentShiftTimes({ rotaRef, staffMember, closeOfShiftDepartment }: RecentShiftTimesProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { isPending, isOwn, choices, department, isTaken, isChosen, choose } = useRecentShiftTimes({
    rotaRef,
    staffMemberId: staffMember.id,
    closeOfShiftDepartment,
  });

  if (isPending) {
    return <div aria-hidden="true" className="h-16 animate-pulse rounded-md bg-muted max-lg:h-36" />;
  }
  if (choices.length === 0) {
    return null;
  }
  const name = firstNameOf(staffMember.name);

  function title() {
    if (isOwn) {
      return t('rota.recentTimes.own', { name });
    }
    return department === null ? t('rota.recentTimes.usual') : t('rota.recentTimes.usualIn', { department });
  }

  function label(time: QuickTime) {
    const times = { start: time.startTime, end: time.endTime };
    if (!time.untilClose) {
      return t('rota.recentTimes.set', times);
    }
    if (time.endTime === null) {
      return t('rota.recentTimes.toCloseVaries', times);
    }
    return time.endsNextDay ? t('rota.recentTimes.toCloseNextDay', times) : t('rota.recentTimes.toClose', times);
  }

  function noShifts() {
    return department === null
      ? t('rota.recentTimes.noShifts', { name })
      : t('rota.recentTimes.noShiftsIn', { name, department });
  }

  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2">
      <span id={titleId} className="text-sm font-medium max-lg:text-base">
        {title()}
      </span>
      <KeepsItsHeight>
        <div className="flex flex-wrap gap-2">
          {choices.map((time) => (
            <Button
              key={label(time)}
              type="button"
              variant="outline"
              className="h-9 flex-auto border-2 border-transparent bg-shift font-semibold text-shift-foreground tabular-nums hover:border-shift-border hover:bg-shift hover:text-shift-foreground disabled:border-dashed disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 max-lg:h-13 max-lg:text-base aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:border-primary aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground"
              aria-pressed={isChosen(time)}
              disabled={isTaken(time)}
              onClick={() => choose(time)}
            >
              <span className="flex flex-col leading-tight">
                <span>{label(time)}</span>
                {isTaken(time) && <span className="text-xs font-normal">{t('rota.recentTimes.taken')}</span>}
              </span>
            </Button>
          ))}
        </div>
      </KeepsItsHeight>
      {!isOwn && <p className="text-sm text-muted-foreground">{noShifts()}</p>}
    </div>
  );
}
