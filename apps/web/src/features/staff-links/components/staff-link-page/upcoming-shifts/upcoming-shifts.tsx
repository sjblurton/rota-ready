import { formatDate, formatWeekRange } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemFooter } from '@/components/item-footer/item-footer';
import { ItemGroup } from '@/components/item-group/item-group';
import { ItemHeader } from '@/components/item-header/item-header';
import { ItemTitle } from '@/components/item-title/item-title';
import { AskForCoverDialog } from './ask-for-cover-dialog/ask-for-cover-dialog';
import { useAskForCover } from './use-ask-for-cover/use-ask-for-cover';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { SeenAllButton } from './seen-all-button/seen-all-button';
import { SeenAllFooter } from './seen-all-footer/seen-all-footer';
import { SeenAllOutcome } from './seen-all-outcome/seen-all-outcome';
import { groupShiftsByWeek } from './group-shifts-by-week/group-shifts-by-week';
import { RespondToShift } from './respond-to-shift/respond-to-shift';
import { unseenShifts } from './unseen-shifts/unseen-shifts';
import { useSeenAll } from './use-seen-all/use-seen-all';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

interface UpcomingShiftsProps {
  token: string;
  focusIfShiftGone: () => void;
}

export function UpcomingShifts({ token, focusIfShiftGone }: UpcomingShiftsProps) {
  const { t } = useTranslation();
  const {
    data: { shifts, timeZone, showsDepartments, today },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const shiftTimes = useShiftTimesFormat(timeZone);
  const { seenAll, isBusy, isMarking, outcome } = useSeenAll(token);
  const askForCover = useAskForCover();

  const weeks = groupShiftsByWeek(shifts, timeZone);
  const unseenCount = unseenShifts(shifts).length;

  return (
    <div className="flex flex-col gap-6">
      {shifts.length === 0 && <p className="text-muted-foreground">{t('staffLink.page.noShifts')}</p>}
      {weeks.map(({ weekStart, shifts: weekShifts }) => (
        <section key={weekStart} aria-labelledby={`week-${weekStart}`} className="flex flex-col gap-3">
          <h3 id={`week-${weekStart}`} className="text-sm font-semibold text-muted-foreground">
            {t('rota.phone.weekRange', formatWeekRange(weekStart, { today }))}
          </h3>
          <ItemGroup aria-labelledby={`week-${weekStart}`} layout="cards">
            {weekShifts.map((shift) => {
              const day = formatDate(new Date(shift.startsAt), { timeZone });
              const times = shiftTimes.times(shift);
              const previousTimes = shift.previous && shiftTimes.previousTimes(shift.previous, shift.startsAt);
              return (
                <Item key={shift.id} role="listitem" tabIndex={-1} variant="outline" size="sm">
                  <ItemHeader>
                    <ItemTitle showsAll>{day}</ItemTitle>
                    <span className="text-sm tabular-nums">{times}</span>
                  </ItemHeader>
                  {(showsDepartments || previousTimes) && (
                    <ItemContent layout="full-width">
                      {showsDepartments && (
                        <ItemDescription look="full">
                          {shift.role
                            ? t('staffLink.page.departmentRole', { department: shift.department, role: shift.role })
                            : shift.department}
                        </ItemDescription>
                      )}
                      {previousTimes && (
                        <ItemDescription look="former-times">
                          {t('staffLink.page.previousTimes', { times: previousTimes })}
                        </ItemDescription>
                      )}
                    </ItemContent>
                  )}
                  <ItemFooter>
                    <ShiftResponseBadge shift={shift} isOwnShift />
                    <RespondToShift
                      token={token}
                      shift={shift}
                      day={day}
                      times={times}
                      onAsk={askForCover.ask}
                      focusIfShiftGone={focusIfShiftGone}
                    />
                  </ItemFooter>
                  {shift.coverRequest?.reason && (
                    <ItemDescription look="own-line">{shift.coverRequest.reason}</ItemDescription>
                  )}
                  {shift.coverRequest && (
                    <ItemDescription look="own-line">{t('staffLink.page.stillYours')}</ItemDescription>
                  )}
                </Item>
              );
            })}
          </ItemGroup>
        </section>
      ))}
      {(unseenCount > 0 || isMarking || outcome) && (
        <SeenAllFooter>
          <SeenAllOutcome isMarking={isMarking} outcome={outcome} stillUnseenCount={unseenCount} />
          {unseenCount > 0 && (
            <SeenAllButton
              count={unseenCount}
              isBusy={isBusy}
              isMarking={isMarking}
              onSeenAll={() => seenAll(shifts)}
            />
          )}
        </SeenAllFooter>
      )}
      <AskForCoverDialog
        token={token}
        asked={askForCover.asked}
        open={askForCover.open}
        onClose={askForCover.close}
        focusIfShiftGone={focusIfShiftGone}
      />
    </div>
  );
}
