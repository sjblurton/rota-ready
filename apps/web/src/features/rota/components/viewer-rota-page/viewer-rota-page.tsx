import { addDays, apiErrorCode, formatLocalDate, localDateOf, rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { WeekLink } from '@/features/rota/components/week-link/week-link';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { refreshingPublishedRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { hasErrorCode } from '@/lib/api/api';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { RotaDayKey } from '@/features/rota/components/rota-day-key/rota-day-key';
import { ViewerPhoneGrid } from './viewer-phone-grid/viewer-phone-grid';
import { ViewerRotaDay } from './viewer-rota-day/viewer-rota-day';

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
  const { times } = useShiftTimesFormat(venue.timeZone);
  if (hasErrorCode(error, apiErrorCode.not_found) || hasErrorCode(departmentsError, apiErrorCode.not_found)) {
    return <Navigate to="/ask-the-owner" replace />;
  }

  const days = rotaDaysOf({ weekStart, today, closedDates: rota.closedDates, bankHolidays: rota.bankHolidays });

  return (
    <SwipeWeeks rotaRef={rotaRef}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {t('rota.weekOf', { date: formatLocalDate(rota.weekStart, { withYear: true }) })}
        </h2>
        <div className="flex flex-wrap gap-2">
          <WeekLink venueId={venueId} weekStart={addDays(weekStart, -7)} department={departmentId}>
            {t('rota.previousWeek')}
          </WeekLink>
          {weekStart !== thisWeekStart && (
            <WeekLink venueId={venueId} weekStart={thisWeekStart} department={departmentId}>
              {t('rota.today')}
            </WeekLink>
          )}
          <WeekLink venueId={venueId} weekStart={addDays(weekStart, 7)} department={departmentId}>
            {t('rota.nextWeek')}
          </WeekLink>
        </div>
      </div>
      <DepartmentTabs rotaRef={rotaRef} refreshing>
        <div className="flex flex-wrap items-center gap-2">
          <RotaStatusBadge status={rota.status} />
        </div>
        {rota.status === rotaStatus.draft && <p>{t('rota.viewer.notPublished')}</p>}
        {rota.status === rotaStatus.published && isPhone && (
          <div className="flex flex-col gap-4">
            {rota.staff.length > 0 && <RotaDayKey shouldShowUnavailable={false} />}
            <ViewerPhoneGrid rota={rota} days={days} timeZone={venue.timeZone} />
          </div>
        )}
        {rota.status === rotaStatus.published && !isPhone && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {days.map((day) => (
              <ViewerRotaDay
                key={day.date}
                day={day}
                shifts={rota.shifts
                  .filter((shift) => localDateOf(new Date(shift.startsAt), venue.timeZone) === day.date)
                  .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
                  .map((shift) => ({
                    shift,
                    staffMember: rota.staff.find(({ id }) => id === shift.staffMemberId),
                    times: times(shift),
                  }))}
              />
            ))}
          </div>
        )}
      </DepartmentTabs>
    </SwipeWeeks>
  );
}
