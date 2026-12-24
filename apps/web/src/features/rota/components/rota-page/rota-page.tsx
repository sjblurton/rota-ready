import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WeekHeader } from '@/features/rota/components/week-header/week-header';
import { BankHolidaysThisWeekAlert } from '@/features/bank-holidays/components/bank-holidays-this-week-alert/bank-holidays-this-week-alert';
import { RotaDayKey } from '@/features/rota/components/rota-day-key/rota-day-key';
import { WarningsSummary } from './warnings-summary/warnings-summary';
import { RotaGrid } from './rota-grid/rota-grid';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { Card, CardContent } from '@/shadcn/components/ui/card';
import { AddRowForm } from './add-row-form/add-row-form';
import { DiscardChangesButton } from './discard-changes-button/discard-changes-button';
import { CopyLastWeekButton } from './copy-last-week-button/copy-last-week-button';
import { DraftWithAi } from './draft-with-ai/draft-with-ai';
import { DepartmentTabs } from '@/features/rota/components/department-tabs/department-tabs';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import { PublishBlockNote } from './publish-block-note/publish-block-note';
import { PublishRotaDialog } from './publish-rota-dialog/publish-rota-dialog';
import { SendUpdatesDialog } from './send-updates-dialog/send-updates-dialog';
import { SwipeWeeks } from '@/features/rota/components/swipe-weeks/swipe-weeks';
import { RotaDraft } from './rota-draft/rota-draft';
import { canCopyLastWeek } from './can-copy-last-week/can-copy-last-week';
import { EmptyWeekActions } from './empty-week-actions/empty-week-actions';
import { PhoneRotaBar } from './phone-rota-bar/phone-rota-bar';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { hasGridRows, refreshingRotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import { weekHeadingId } from './focus-target-ids/focus-target-ids';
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
  const hasWeekStarted = weekStart <= thisWeekStart;
  const hasBigEmptyWeekButtons = isPhone && canCopyLastWeek(rota);
  const emptyWeekActions = hasBigEmptyWeekButtons && (
    <EmptyWeekActions rotaRef={rotaRef} weekStarted={hasWeekStarted} />
  );
  const rotaKey = `${rotaRef.departmentId}-${weekStart}`;

  return (
    <RotaFocusTargetsContext value={focusTargets}>
      <SwipeWeeks rotaRef={rotaRef}>
        <PageHelpLink task={rota.status === rotaStatus.published ? 'see-whos-confirmed' : 'build-a-week'} />
        <WeekHeader
          venueId={venueId}
          weekStart={rota.weekStart}
          thisWeekStart={thisWeekStart}
          today={today}
          department={department}
          headingRef={focusTargets.register(weekHeadingId)}
        />
        <DepartmentTabs rotaRef={rotaRef} status={rota.status}>
          <RotaDraft key={rotaKey} rotaRef={rotaRef}>
            <>
              <div className="flex flex-wrap items-center gap-2 empty:hidden">
                {!isPhone && <RotaStatusBadge status={rota.status} />}
                {!isPhone && <PublishRotaDialog rotaRef={rotaRef} />}
                {!isPhone && <SendUpdatesDialog rotaRef={rotaRef} />}
                {!isPhone && <DiscardChangesButton rotaRef={rotaRef} />}
                {!isPhone && <CopyLastWeekButton rotaRef={rotaRef} />}
                {!isPhone && <DraftWithAi rotaRef={rotaRef} weekStarted={hasWeekStarted} />}
              </div>
              {!hasBigEmptyWeekButtons && <PublishBlockNote rotaRef={rotaRef} />}
              <Card className="overflow-visible max-lg:rounded-none max-lg:bg-transparent max-lg:py-0 max-lg:ring-0 lg:overflow-hidden">
                <CardContent className="flex flex-col gap-4 max-lg:gap-2 max-lg:px-0">
                  {!isPhone && <BankHolidaysThisWeekAlert rotaRef={rotaRef} today={today} />}
                  {staffMembers.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.noStaff')}</p>}
                  {staffMembers.length > 0 && !hasGridRows(rota) && (
                    <p className="text-sm text-muted-foreground">{t(isPhone ? 'rota.phone.noRows' : 'rota.noRows')}</p>
                  )}
                  {!isPhone && hasGridRows(rota) && <RotaDayKey shouldShowUnavailable />}
                  {hasGridRows(rota) && <WarningsSummary rotaRef={rotaRef} />}
                  {hasGridRows(rota) && <RotaGrid rotaRef={rotaRef} today={today} phoneNotice={emptyWeekActions} />}
                  {!hasGridRows(rota) && emptyWeekActions}
                  {!isPhone && <AddRowForm rotaRef={rotaRef} />}
                </CardContent>
              </Card>
              {isPhone && <PhoneRotaBar rotaRef={rotaRef} weekStarted={hasWeekStarted} today={today} />}
            </>
          </RotaDraft>
        </DepartmentTabs>
      </SwipeWeeks>
    </RotaFocusTargetsContext>
  );
}
