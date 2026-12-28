import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { InertWhileLeaving } from '@/features/rota/components/inert-while-leaving/inert-while-leaving';
import { canCopyLastWeek } from '@/features/rota/components/rota-page/can-copy-last-week/can-copy-last-week';
import { PublishBlockNote } from '@/features/rota/components/rota-page/publish-block-note/publish-block-note';
import { RotaCard } from '@/features/rota/components/rota-page/rota-card/rota-card';
import { RotaGrid } from '@/features/rota/components/rota-page/rota-grid/rota-grid';
import { RotaRowsNote } from '@/features/rota/components/rota-page/rota-rows-note/rota-rows-note';
import { useCanDraftWithAi } from '@/features/rota/components/rota-page/use-can-draft-with-ai/use-can-draft-with-ai';
import { WarningsSummary } from '@/features/rota/components/rota-page/warnings-summary/warnings-summary';
import { hasGridRows, rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EmptyWeekActions } from './empty-week-actions/empty-week-actions';
import { PhoneRotaBar } from './phone-rota-bar/phone-rota-bar';

interface PhoneRotaProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
  today: string;
}

export function PhoneRota({ rotaRef, weekStarted, today }: PhoneRotaProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const canDraft = useCanDraftWithAi({ rotaRef, weekStarted });
  const isEmptyDraft = rota.status === rotaStatus.draft && rota.shifts.length === 0;
  const emptyWeekActions = isEmptyDraft && (canCopyLastWeek(rota) || canDraft) && (
    <EmptyWeekActions rotaRef={rotaRef} weekStarted={weekStarted} />
  );

  return (
    <>
      <InertWhileLeaving>
        {!emptyWeekActions && <PublishBlockNote rotaRef={rotaRef} />}
        <RotaCard>
          <RotaRowsNote rotaRef={rotaRef} noRows={t('rota.phone.noRows')} />
          {hasGridRows(rota) && <WarningsSummary rotaRef={rotaRef} />}
          {hasGridRows(rota) && <RotaGrid rotaRef={rotaRef} today={today} phoneNotice={emptyWeekActions} />}
          {!hasGridRows(rota) && emptyWeekActions}
        </RotaCard>
      </InertWhileLeaving>
      <PhoneRotaBar rotaRef={rotaRef} weekStarted={weekStarted} today={today} />
    </>
  );
}
