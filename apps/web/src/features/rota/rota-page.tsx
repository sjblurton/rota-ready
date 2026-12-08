import { addDays, formatLocalDate } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BankHolidaysThisWeekAlert } from '@/features/bank-holidays/bank-holidays-this-week-alert';
import { RotaDayKey } from '@/features/rota/rota-days';
import { RestWarningsSummary } from '@/features/rota/rest-warnings';
import { RotaGrid } from '@/features/rota/rota-grid';
import { Card, CardContent } from '@/components/ui/card';
import { AddRowForm } from '@/features/rota/add-row-form';
import { AskAboutThisWeekPanel } from '@/features/rota/ask-about-this-week-panel';
import { CopyLastWeekButton } from '@/features/rota/copy-last-week-button';
import { DepartmentTabs } from '@/features/rota/department-tabs';
import { DraftWithAi } from '@/features/rota/draft-with-ai-panel';
import { RotaStatusBadge } from '@/features/rota/rota-status-badge';
import { PublishRotaDialog } from '@/features/rota/publish-rota-dialog';
import { SendUpdatesDialog } from '@/features/rota/send-updates-dialog';
import { WeekLink } from '@/features/rota/week-link';
import { hasGridRows, rotaQuery, type RotaRef } from '@/features/rota/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';

interface RotaPageProps {
  rotaRef: RotaRef;
  department: string | undefined;
  thisWeekStart: string;
  today: string;
}

export function RotaPage({ rotaRef, department, thisWeekStart, today }: RotaPageProps) {
  const { t } = useTranslation();
  const { venueId, weekStart } = rotaRef;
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
