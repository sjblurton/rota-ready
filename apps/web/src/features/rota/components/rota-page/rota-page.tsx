import { rotaStatus } from '@rota-ready/shared';
import { WeekHeader } from '@/features/rota/components/week-header/week-header';
import { ComputerRota } from './computer-rota/computer-rota';
import { PhoneRota } from './phone-rota/phone-rota';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { RotaDraft } from './rota-draft/rota-draft';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { weekHeadingId } from './focus-target-ids/focus-target-ids';
import { RotaFocusTargetsContext } from './use-rota-focus-targets/use-rota-focus-targets';
import { useRotaPage } from './use-rota-page';
import { WeekCoverRequests } from './week-cover-requests/week-cover-requests';
import { OpenedShiftContext } from './use-opened-shift/use-opened-shift';

interface RotaPageProps {
  rotaRef: RotaRef;
  department: string | undefined;
  thisWeekStart: string;
  today: string;
}

export function RotaPage({ rotaRef, department, thisWeekStart, today }: RotaPageProps) {
  const { venueId, weekStart } = rotaRef;
  const { rota, isPhone, offersHelp, focusTargets, opened, setOpened } = useRotaPage(rotaRef);
  const hasWeekStarted = weekStart <= thisWeekStart;
  const rotaKey = `${rotaRef.departmentId}-${weekStart}`;

  return (
    <RotaFocusTargetsContext value={focusTargets}>
      <OpenedShiftContext value={{ opened, setOpened }}>
        <SwipeWeeks rotaRef={rotaRef}>
          {offersHelp && (
            <PageHelpLink task={rota.status === rotaStatus.published ? 'see-whos-confirmed' : 'build-a-week'} />
          )}
          <WeekHeader
            venueId={venueId}
            weekStart={rota.weekStart}
            thisWeekStart={thisWeekStart}
            today={today}
            department={department}
            headingRef={focusTargets.register(weekHeadingId)}
          />
          <IgnoreClicksWhileLeaving leaving="week">
            <WeekCoverRequests key={weekStart} rotaRef={rotaRef} />
          </IgnoreClicksWhileLeaving>
          <DepartmentTabs rotaRef={rotaRef} status={rota.status} archivedName={rota.archivedDepartment}>
            <RotaDraft key={rotaKey} rotaRef={rotaRef}>
              {isPhone ? (
                <IgnoreClicksWhileLeaving leaving="rota">
                  <PhoneRota rotaRef={rotaRef} weekStarted={hasWeekStarted} today={today} />
                </IgnoreClicksWhileLeaving>
              ) : (
                <ComputerRota rotaRef={rotaRef} weekStarted={hasWeekStarted} today={today} />
              )}
            </RotaDraft>
          </DepartmentTabs>
        </SwipeWeeks>
      </OpenedShiftContext>
    </RotaFocusTargetsContext>
  );
}
