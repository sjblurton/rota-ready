import { apiErrorCode, rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { WeekHeader } from '@/features/rota/components/week-header/week-header';
import { refreshingPublishedRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { hasErrorCode } from '@/lib/api/api';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ComputerViewerRota } from './computer-viewer-rota/computer-viewer-rota';
import { PhoneViewerRota } from './phone-viewer-rota/phone-viewer-rota';
import { ViewerDaySheet } from './viewer-day-sheet/viewer-day-sheet';

interface ViewerRotaPageProps {
  rotaRef: RotaRef;
  thisWeekStart: string;
  today: string;
}

export function ViewerRotaPage({ rotaRef, thisWeekStart, today }: ViewerRotaPageProps) {
  const { t } = useTranslation();
  const { venueId, departmentId, weekStart } = rotaRef;
  const { data: rota, error } = useSuspenseQuery(refreshingPublishedRotaQuery(rotaRef));
  const { error: departmentsError } = useSuspenseQuery(refreshingDepartmentsQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const isPhone = usePhoneLayout();
  if (hasErrorCode(error, apiErrorCode.not_found) || hasErrorCode(departmentsError, apiErrorCode.not_found)) {
    return <Navigate to="/ask-the-owner" replace />;
  }

  const days = rotaDaysOf({ weekStart, today, closedDates: rota.closedDates, bankHolidays: rota.bankHolidays });

  return (
    <SwipeWeeks rotaRef={rotaRef}>
      <WeekHeader
        venueId={venueId}
        weekStart={rota.weekStart}
        thisWeekStart={thisWeekStart}
        today={today}
        department={departmentId}
      />
      <DepartmentTabs rotaRef={rotaRef} status={rota.status} refreshing archivedName={rota.archivedDepartment}>
        <ViewerDaySheet key={`${departmentId}-${weekStart}`} rota={rota} days={days} timeZone={venue.timeZone}>
          {isPhone ? (
            <PhoneViewerRota rota={rota} days={days} timeZone={venue.timeZone} />
          ) : (
            <ComputerViewerRota rota={rota} days={days} timeZone={venue.timeZone} />
          )}
        </ViewerDaySheet>
        {rota.status === rotaStatus.draft && <p>{t('rota.viewer.notPublished')}</p>}
      </DepartmentTabs>
    </SwipeWeeks>
  );
}
