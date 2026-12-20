import { formatDate, formatLocalDate } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/shadcn/components/ui/card';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { ConfirmAllOutcome } from './confirm-all-outcome/confirm-all-outcome';
import { ConfirmWeekShifts } from './confirm-week-shifts/confirm-week-shifts';
import { groupShiftsByWeek } from './group-shifts-by-week/group-shifts-by-week';
import { RespondToShift } from './respond-to-shift/respond-to-shift';
import { shiftsToConfirm } from './shifts-to-confirm/shifts-to-confirm';
import { useConfirmWeeks } from './use-confirm-weeks/use-confirm-weeks';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

export function UpcomingShifts({ token }: { token: string }) {
  const { t } = useTranslation();
  const {
    data: { shifts, timeZone, showsDepartments },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const shiftTimes = useShiftTimesFormat(timeZone);
  const { confirmWeek, isBusy, isConfirming, confirmingShiftIds, outcome } = useConfirmWeeks(token);

  const weeks = groupShiftsByWeek(shifts, timeZone);
  const firstYear = weeks[0]?.weekStart.slice(0, 4);
  const weekLabel = (weekStart: string) =>
    formatLocalDate(weekStart, { withYear: weekStart.slice(0, 4) !== firstYear });
  const outcomeWeek = weeks.find(({ weekStart }) => weekStart === outcome?.weekStart);
  const confirmAllOutcome = (
    <ConfirmAllOutcome
      isConfirming={isConfirming}
      outcome={outcome}
      weekLabel={outcome ? weekLabel(outcome.weekStart) : ''}
      stillPendingCount={shiftsToConfirm(outcomeWeek?.shifts ?? []).length}
    />
  );

  if (shifts.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {confirmAllOutcome}
        <p className="text-muted-foreground">{t('staffLink.page.noShifts')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {confirmAllOutcome}
      {weeks.map(({ weekStart, shifts: weekShifts }) => (
        <section key={weekStart} aria-labelledby={`week-${weekStart}`} className="flex flex-col gap-3">
          <h3 id={`week-${weekStart}`} className="text-sm font-semibold text-muted-foreground">
            {t('staffLink.page.weekOf', { date: weekLabel(weekStart) })}
          </h3>
          <ConfirmWeekShifts
            weekShifts={weekShifts}
            weekHeadingId={`week-${weekStart}`}
            isBusy={isBusy}
            confirmingShiftIds={confirmingShiftIds}
            onConfirm={() => confirmWeek({ weekStart, weekShifts })}
          />
          <ul aria-labelledby={`week-${weekStart}`} className="flex flex-col gap-2">
            {weekShifts.map((shift) => {
              const day = formatDate(new Date(shift.startsAt), { timeZone });
              const times = shiftTimes.times(shift);
              const previousTimes = shift.previous && shiftTimes.previousTimes(shift.previous, shift.startsAt);
              return (
                <li key={shift.id}>
                  <Card size="sm">
                    <CardContent className="flex flex-col gap-3">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="font-medium">{day}</span>
                        <span className="tabular-nums">{times}</span>
                      </div>
                      {showsDepartments && (
                        <p className="text-sm text-muted-foreground">
                          {shift.role
                            ? t('staffLink.page.departmentRole', { department: shift.department, role: shift.role })
                            : shift.department}
                        </p>
                      )}
                      {previousTimes && (
                        <p className="text-right text-sm text-muted-foreground tabular-nums">
                          {t('staffLink.page.previousTimes', { times: previousTimes })}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ShiftResponseBadge response={shift.response} started={shift.started} />
                        <RespondToShift token={token} shift={shift} day={day} times={times} />
                      </div>
                      {shift.declineReason && <p className="text-sm text-muted-foreground">{shift.declineReason}</p>}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
