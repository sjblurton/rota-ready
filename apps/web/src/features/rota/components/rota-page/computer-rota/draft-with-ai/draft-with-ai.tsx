import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { CardDescription, CardTitle } from '@/shadcn/components/ui/card';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';

interface DraftWithAiProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function DraftWithAi({ rotaRef, weekStarted }: DraftWithAiProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { controls, panel } = useRotaDraft();
  const titleId = useId();
  const [open, setOpen] = useState(false);

  if (!canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status })) {
    return null;
  }

  return (
    <>
      <IgnoreClicksWhileLeaving>
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((wasOpen) => !wasOpen)}>
          {t('rota.draft.button')}
        </Button>
      </IgnoreClicksWhileLeaving>
      {open && (
        <section aria-labelledby={titleId} className="basis-full">
          <DraftWithAiPanel ref={panel} rotaRef={rotaRef} controls={controls}>
            <CardTitle>
              <h3 id={titleId}>{t('rota.draft.title')}</h3>
            </CardTitle>
            <CardDescription>{t('rota.draft.description')}</CardDescription>
          </DraftWithAiPanel>
        </section>
      )}
    </>
  );
}
