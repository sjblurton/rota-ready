import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { DraftWithAiPanel } from './draft-with-ai-panel/draft-with-ai-panel';

interface DraftWithAiProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function DraftWithAi({ rotaRef, weekStarted }: DraftWithAiProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const [open, setOpen] = useState(false);

  if (weekStarted || !venue.canDraftRota || rota.status !== rotaStatus.draft) {
    return null;
  }

  return (
    <>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((wasOpen) => !wasOpen)}>
        {t('rota.draft.button')}
      </Button>
      {open && (
        <div className="basis-full" data-swipe="off">
          <DraftWithAiPanel rotaRef={rotaRef} />
        </div>
      )}
    </>
  );
}
