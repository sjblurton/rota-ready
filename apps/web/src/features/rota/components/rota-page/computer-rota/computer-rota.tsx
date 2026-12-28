import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BankHolidaysThisWeekAlert } from '@/features/bank-holidays/components/bank-holidays-this-week-alert/bank-holidays-this-week-alert';
import { CompareDialog } from '@/features/rota/components/compare-dialog/compare-dialog';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { AddRowForm } from '@/features/rota/components/rota-page/add-row-form/add-row-form';
import { PublishBlockNote } from '@/features/rota/components/rota-page/publish-block-note/publish-block-note';
import { PublishRotaDialog } from '@/features/rota/components/rota-page/publish-rota-dialog/publish-rota-dialog';
import { RotaCard } from '@/features/rota/components/rota-page/rota-card/rota-card';
import { RotaGrid } from '@/features/rota/components/rota-page/rota-grid/rota-grid';
import { RotaRowsNote } from '@/features/rota/components/rota-page/rota-rows-note/rota-rows-note';
import { SendUpdatesDialog } from '@/features/rota/components/rota-page/send-updates-dialog/send-updates-dialog';
import { WarningsSummary } from '@/features/rota/components/rota-page/warnings-summary/warnings-summary';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import { hasGridRows, rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { CopyLastWeekButton } from './copy-last-week-button/copy-last-week-button';
import { DiscardChangesButton } from './discard-changes-button/discard-changes-button';
import { DraftWithAi } from './draft-with-ai/draft-with-ai';

interface ComputerRotaProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
  today: string;
}

export function ComputerRota({ rotaRef, weekStarted, today }: ComputerRotaProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        <RotaStatusBadge status={rota.status} />
        <IgnoreClicksWhileLeaving>
          <CompareDialog rotaRef={rotaRef} />
          <PublishRotaDialog rotaRef={rotaRef} today={today} />
          <SendUpdatesDialog rotaRef={rotaRef} today={today} />
          <DiscardChangesButton rotaRef={rotaRef} />
        </IgnoreClicksWhileLeaving>
        <CopyLastWeekButton rotaRef={rotaRef} />
        <DraftWithAi rotaRef={rotaRef} weekStarted={weekStarted} />
      </div>
      <IgnoreClicksWhileLeaving>
        <PublishBlockNote rotaRef={rotaRef} />
        <RotaCard>
          <BankHolidaysThisWeekAlert rotaRef={rotaRef} today={today} />
          <RotaRowsNote rotaRef={rotaRef} noRows={t('rota.noRows')} />
          {hasGridRows(rota) && <DayKeyList />}
          {hasGridRows(rota) && <WarningsSummary rotaRef={rotaRef} />}
          {hasGridRows(rota) && <RotaGrid rotaRef={rotaRef} today={today} />}
          <AddRowForm rotaRef={rotaRef} />
        </RotaCard>
      </IgnoreClicksWhileLeaving>
    </>
  );
}
