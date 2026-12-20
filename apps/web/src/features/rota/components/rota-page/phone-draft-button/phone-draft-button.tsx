import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { usePhoneDraft } from '@/features/rota/components/rota-page/use-phone-draft/use-phone-draft';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { Button } from '@/shadcn/components/ui/button';

interface PhoneDraftButtonProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function PhoneDraftButton({ rotaRef, weekStarted }: PhoneDraftButtonProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { open } = usePhoneDraft();
  const button = useRef<HTMLButtonElement>(null);

  if (!canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status })) {
    return null;
  }

  return (
    <Button ref={button} size="sm" variant="outline" onClick={() => open(button.current)}>
      {t('rota.draft.button')}
    </Button>
  );
}
