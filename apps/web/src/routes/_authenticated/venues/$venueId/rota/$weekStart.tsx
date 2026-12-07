import { addDays, formatLocalDate, localDateOf, weekStartOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { BankHolidaysThisWeekAlert } from '@/features/bank-holidays/bank-holidays-this-week-alert';
import { RotaDayKey } from '@/features/rota/rota-days';
import { RestWarningsSummary } from '@/features/rota/rest-warnings';
import { RotaGrid } from '@/features/rota/rota-grid';
import { RotaLoadError } from '@/features/rota/rota-load-error';
import { Card, CardContent } from '@/components/ui/card';
import { departmentsQuery } from '@/features/departments/department-queries';
import { AddRowForm } from '@/features/rota/add-row-form';
import { AskAboutThisWeekPanel } from '@/features/rota/ask-about-this-week-panel';
import { CopyLastWeekButton } from '@/features/rota/copy-last-week-button';
import { DepartmentTabs } from '@/features/rota/department-tabs';
import { DraftWithAi } from '@/features/rota/draft-with-ai-panel';
import { RotaStatusBadge } from '@/features/rota/rota-status-badge';
import { PublishRotaDialog } from '@/features/rota/publish-rota-dialog';
import { SendUpdatesDialog } from '@/features/rota/send-updates-dialog';
import { WeekLink } from '@/features/rota/week-link';
import { rememberViewedWeek } from '@/features/rota/last-viewed-week';
import { openingHoursOfEveryDepartment } from '@/features/opening-hours/opening-hours-queries';
import { hasGridRows, rotaQuery, rotaStatusesQuery } from '@/features/rota/rota-queries';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';
import { unavailableDatesQuery } from '@/features/unavailable-dates/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/unavailable-every-week-queries';
import { venueQuery } from '@/features/venues/venue-queries';

const rotaSearchSchema = z.object({
  department: z.uuid().optional().catch(undefined),
});

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/$weekStart')({
  validateSearch: rotaSearchSchema,
  loaderDeps: ({ search }) => ({ department: search.department }),
  loader: async ({ context, params, deps }) => {
    const { venueId, weekStart } = params;
    const [venue, departments] = await Promise.all([
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(departmentsQuery(venueId)),
    ]);
    const departmentId = deps.department ?? departments[0]?.id ?? '';
    const rotaRef = { venueId, departmentId, weekStart };
    await Promise.all([
      context.queryClient.query(rotaQuery(rotaRef)),
      context.queryClient.query(rotaStatusesQuery(venueId, weekStart)),
      context.queryClient.query(staffMembersQuery(venueId)),
      context.queryClient.query(rolesQuery(venueId)),
      ...openingHoursOfEveryDepartment(venueId, departments).map((query) => context.queryClient.query(query)),
      context.queryClient.query(specialDaysQuery(venueId)),
      context.queryClient.query(unavailableDatesQuery(venueId)),
      context.queryClient.query(unavailableEveryWeekQuery(venueId)),
    ]);
    rememberViewedWeek(venueId, weekStart);
    const now = new Date();
    return { thisWeekStart: weekStartOf(now, venue.timeZone), today: localDateOf(now, venue.timeZone), rotaRef };
  },
  errorComponent: RotaLoadError,
  component: RotaPage,
});

function RotaPage() {
  const { t } = useTranslation();
  const { venueId, weekStart } = Route.useParams();
  const { department } = Route.useSearch();
  const { thisWeekStart, today, rotaRef } = Route.useLoaderData();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const rotaKey = `${rotaRef.departmentId}-${weekStart}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {t('rota.weekOf', {
            date: formatLocalDate(rota.weekStart, { withYear: true }),
          })}
        </h2>
        <div className="flex flex-wrap gap-2">
          <WeekLink venueId={venueId} weekStart={addDays(weekStart, -7)} department={department}>
            {t('rota.previousWeek')}
          </WeekLink>
          {weekStart !== thisWeekStart && (
            <WeekLink venueId={venueId} weekStart={thisWeekStart} department={department}>
              {t('rota.today')}
            </WeekLink>
          )}
          <WeekLink venueId={venueId} weekStart={addDays(weekStart, 7)} department={department}>
            {t('rota.nextWeek')}
          </WeekLink>
        </div>
      </div>
      <DepartmentTabs rotaRef={rotaRef}>
        <div key={rotaKey} className="flex flex-wrap items-center gap-2">
          <RotaStatusBadge status={rota.status} />
          <PublishRotaDialog rotaRef={rotaRef} />
          <SendUpdatesDialog rotaRef={rotaRef} />
          <CopyLastWeekButton rotaRef={rotaRef} />
          <DraftWithAi rotaRef={rotaRef} weekStarted={weekStart <= thisWeekStart} />
        </div>
        <Card>
          <CardContent className="flex flex-col gap-4">
            <BankHolidaysThisWeekAlert rotaRef={rotaRef} today={today} />
            {staffMembers.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.noStaff')}</p>}
            {staffMembers.length > 0 && !hasGridRows(rota) && (
              <p className="text-sm text-muted-foreground">{t('rota.noRows')}</p>
            )}
            {hasGridRows(rota) && <RotaDayKey />}
            {hasGridRows(rota) && <RestWarningsSummary rotaRef={rotaRef} />}
            {hasGridRows(rota) && <RotaGrid rotaRef={rotaRef} today={today} />}
            <AddRowForm key={rotaKey} rotaRef={rotaRef} />
          </CardContent>
        </Card>
      </DepartmentTabs>
      <AskAboutThisWeekPanel key={weekStart} venueId={venueId} weekStart={weekStart} />
    </div>
  );
}
