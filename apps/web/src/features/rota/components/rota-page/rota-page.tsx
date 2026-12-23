import { addDays, formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BankHolidaysThisWeekAlert } from '@/features/bank-holidays/components/bank-holidays-this-week-alert/bank-holidays-this-week-alert';
import { RotaDayKey } from '@/features/rota/components/rota-day-key/rota-day-key';
import { WarningsSummary } from './warnings-summary/warnings-summary';
import { RotaGrid } from './rota-grid/rota-grid';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { Card, CardContent } from '@/shadcn/components/ui/card';
import { AddRowForm } from './add-row-form/add-row-form';
import { CopyLastWeekButton } from './copy-last-week-button/copy-last-week-button';
import { DraftWithAi } from './draft-with-ai/draft-with-ai';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import { PublishBlockNote } from './publish-block-note/publish-block-note';
import { PublishRotaDialog } from './publish-rota-dialog/publish-rota-dialog';
import { SendUpdatesDialog } from './send-updates-dialog/send-updates-dialog';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { RotaDraft } from './rota-draft/rota-draft';
import { PhoneDraftButton } from './phone-draft-button/phone-draft-button';
import { PhoneRotaBar } from './phone-rota-bar/phone-rota-bar';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { WeekLink } from '@/features/rota/components/week-link/week-link';
import { hasGridRows, refreshingRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { SideSheetsContext, useSideSheets } from '@/lib/side-sheets/side-sheets';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import { RotaFocusTargetsContext } from './use-rota-focus-targets/use-rota-focus-targets';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

interface RotaPageProps {
  rotaRef: RotaRef;
  department: string | undefined;
  thisWeekStart: string;
  today: string;
}

export function RotaPage({ rotaRef, department, thisWeekStart, today }: RotaPageProps) {
  const { t } = useTranslation();
  const { venueId, weekStart } = rotaRef;
  const { data: rota } = useSuspenseQuery(refreshingRotaQuery(rotaRef));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const isPhone = usePhoneLayout();
  const focusTargets = useElementReferences();
  const sideSheets = useSideSheets();
  const isWeekEmpty = rota.shifts.length === 0;
  const hasWeekStarted = weekStart <= thisWeekStart;
  const rotaKey = `${rotaRef.departmentId}-${weekStart}`;

  return (
    <RotaFocusTargetsContext value={focusTargets}>
      <SideSheetsContext value={sideSheets}>
        <SwipeWeeks rotaRef={rotaRef}>
          <PageHelpLink task={rota.status === rotaStatus.published ? 'see-whos-confirmed' : 'build-a-week'} />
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
            <RotaDraft key={rotaKey} rotaRef={rotaRef}>
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <RotaStatusBadge status={rota.status} />
                  {!isPhone && <PublishRotaDialog rotaRef={rotaRef} />}
                  {!isPhone && <SendUpdatesDialog rotaRef={rotaRef} />}
                  {(!isPhone || isWeekEmpty) && <CopyLastWeekButton rotaRef={rotaRef} />}
                  {!isPhone && <DraftWithAi rotaRef={rotaRef} weekStarted={hasWeekStarted} />}
                  {isPhone && isWeekEmpty && <PhoneDraftButton rotaRef={rotaRef} weekStarted={hasWeekStarted} />}
                </div>
                <PublishBlockNote rotaRef={rotaRef} />
                <Card className="overflow-visible lg:overflow-hidden">
                  <CardContent className="flex flex-col gap-4">
                    <BankHolidaysThisWeekAlert rotaRef={rotaRef} today={today} />
                    {staffMembers.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.noStaff')}</p>}
                    {staffMembers.length > 0 && !hasGridRows(rota) && (
                      <p className="text-sm text-muted-foreground">
                        {t(isPhone ? 'rota.phone.noRows' : 'rota.noRows')}
                      </p>
                    )}
                    {hasGridRows(rota) && <RotaDayKey shouldShowUnavailable />}
                    {hasGridRows(rota) && <WarningsSummary rotaRef={rotaRef} />}
                    {hasGridRows(rota) && <RotaGrid rotaRef={rotaRef} today={today} />}
                    {!isPhone && <AddRowForm rotaRef={rotaRef} />}
                  </CardContent>
                </Card>
                {isPhone && <PhoneRotaBar rotaRef={rotaRef} weekStarted={hasWeekStarted} />}
              </>
            </RotaDraft>
          </DepartmentTabs>
        </SwipeWeeks>
      </SideSheetsContext>
    </RotaFocusTargetsContext>
  );
}
