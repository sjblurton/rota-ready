import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';

interface DraftWithAiProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function DraftWithAi({ rotaRef, weekStarted }: DraftWithAiProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { controls, tellWhetherShown } = useRotaDraft();
  const [open, setOpen] = useState(false);

  function toggle() {
    tellWhetherShown(!open);
    setOpen(!open);
  }

  if (!canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status })) {
    return null;
  }

  return (
    <>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={toggle}>
        {t('rota.draft.button')}
      </Button>
      {open && (
        <div className="basis-full" data-swipe="off">
          <DraftWithAiPanel rotaRef={rotaRef} controls={controls} isInDialog={false} />
        </div>
      )}
    </>
  );
}
