import { formatDate, formatLocalDate } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemTitle,
} from '@/shadcn/components/ui/item';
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
  const outcomeWeekLabel = outcome ? weekLabel(outcome.weekStart) : '';
  const stillPendingCount = shiftsToConfirm(outcomeWeek?.shifts ?? []).length;

  return (
    <div className="flex flex-col gap-6">
      <ConfirmAllOutcome
        isConfirming={isConfirming}
        outcome={outcome}
        weekLabel={outcomeWeekLabel}
        stillPendingCount={stillPendingCount}
      />
      {shifts.length === 0 && <p className="text-muted-foreground">{t('staffLink.page.noShifts')}</p>}
      {weeks.map(({ weekStart, shifts: weekShifts }) => (
        <section key={weekStart} aria-labelledby={`week-${weekStart}`} className="flex flex-col gap-3">
          <h3 id={`week-${weekStart}`} className="text-sm font-semibold text-muted-foreground">
            {t('staffLink.page.weekOf', { date: weekLabel(weekStart) })}
          </h3>
          <ItemGroup aria-labelledby={`week-${weekStart}`} className="gap-2">
            {weekShifts.map((shift) => {
              const day = formatDate(new Date(shift.startsAt), { timeZone });
              const times = shiftTimes.times(shift);
              const previousTimes = shift.previous && shiftTimes.previousTimes(shift.previous, shift.startsAt);
              return (
                <Item key={shift.id} role="listitem" variant="outline" size="sm">
                  <ItemHeader className="items-baseline gap-4">
                    <ItemTitle className="line-clamp-none">{day}</ItemTitle>
                    <span className="text-sm tabular-nums">{times}</span>
                  </ItemHeader>
                  {(showsDepartments || previousTimes) && (
                    <ItemContent className="basis-full">
                      {showsDepartments && (
                        <ItemDescription className="line-clamp-none">
                          {shift.role
                            ? t('staffLink.page.departmentRole', { department: shift.department, role: shift.role })
                            : shift.department}
                        </ItemDescription>
                      )}
                      {previousTimes && (
                        <ItemDescription className="line-clamp-none text-right tabular-nums">
                          {t('staffLink.page.previousTimes', { times: previousTimes })}
                        </ItemDescription>
                      )}
                    </ItemContent>
                  )}
                  <ItemFooter className="flex-wrap">
                    <ShiftResponseBadge response={shift.response} started={shift.started} />
                    <RespondToShift token={token} shift={shift} day={day} times={times} />
                  </ItemFooter>
                  {shift.declineReason && (
                    <ItemDescription className="line-clamp-none basis-full">{shift.declineReason}</ItemDescription>
                  )}
                </Item>
              );
            })}
          </ItemGroup>
          <ConfirmWeekShifts
            weekShifts={weekShifts}
            weekHeadingId={`week-${weekStart}`}
            isBusy={isBusy}
            confirmingShiftIds={confirmingShiftIds}
            onConfirm={() => confirmWeek({ weekStart, weekShifts })}
          />
        </section>
      ))}
    </div>
  );
}
