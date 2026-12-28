import { LoaderCircleIcon } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSuspenseQuery } from '@tanstack/react-query';
import { canCopyLastWeek } from '@/features/rota/components/rota-page/can-copy-last-week/can-copy-last-week';
import { BigButton } from '@/features/rota/components/rota-page/phone-rota/big-button/big-button';
import { useCopyLastWeek } from '@/features/rota/components/rota-page/copy-last-week-mutation/copy-last-week-mutation';
import { PublishBlockNote } from '@/features/rota/components/rota-page/publish-block-note/publish-block-note';
import { useCanDraftWithAi } from '@/features/rota/components/rota-page/use-can-draft-with-ai/use-can-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface EmptyWeekActionsProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function EmptyWeekActions({ rotaRef, weekStarted }: EmptyWeekActionsProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const copyLastWeek = useCopyLastWeek(rotaRef);
  const canDraft = useCanDraftWithAi({ rotaRef, weekStarted });
  const { open: openDraft } = useRotaDraft();
  const draftButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex flex-col gap-2.5 border-b py-3.5">
      {canCopyLastWeek(rota) && (
        <BigButton disabled={copyLastWeek.isPending} onClick={(event) => copyLastWeek.copy(event.currentTarget)}>
          {copyLastWeek.isPending && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
          {t('rota.copyLastWeek.button')}
        </BigButton>
      )}
      {canDraft && (
        <BigButton ref={draftButton} variant="outline" onClick={() => openDraft(draftButton.current)}>
          {t('rota.draft.button')}
        </BigButton>
      )}
      <PublishBlockNote rotaRef={rotaRef} />
    </div>
  );
}
