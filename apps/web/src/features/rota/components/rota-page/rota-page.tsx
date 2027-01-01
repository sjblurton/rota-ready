import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { rotaStatus } from '@rota-ready/shared';
import { useState } from 'react';
import { WeekHeader } from '@/features/rota/components/week-header/week-header';
import { ComputerRota } from './computer-rota/computer-rota';
import { PhoneRota } from './phone-rota/phone-rota';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { RotaDraft } from './rota-draft/rota-draft';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import { weekHeadingId } from './focus-target-ids/focus-target-ids';
import { RotaFocusTargetsContext } from './use-rota-focus-targets/use-rota-focus-targets';
import { useRefreshingRota } from './use-refreshing-rota/use-refreshing-rota';
import { WeekCoverRequests } from './week-cover-requests/week-cover-requests';
import { OpenedShiftContext, type OpenedShift } from './use-opened-shift/use-opened-shift';

interface RotaPageProps {
  rotaRef: RotaRef;
  department: string | undefined;
  thisWeekStart: string;
  today: string;
}

export function RotaPage({ rotaRef, department, thisWeekStart, today }: RotaPageProps) {
  const { venueId, weekStart } = rotaRef;
  const rota = useRefreshingRota(rotaRef);
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(venueId);
  const focusTargets = useElementReferences();
  const [opened, setOpened] = useState<OpenedShift | null>(null);
  const hasWeekStarted = weekStart <= thisWeekStart;
  const rotaKey = `${rotaRef.departmentId}-${weekStart}`;

  return (
    <RotaFocusTargetsContext value={focusTargets}>
      <OpenedShiftContext value={{ opened, setOpened }}>
        <SwipeWeeks rotaRef={rotaRef}>
          {!isManager && (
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
