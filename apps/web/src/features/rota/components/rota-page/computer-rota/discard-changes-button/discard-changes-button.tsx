import { LoaderCircleIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import { useDiscardChanges } from '@/features/rota/components/rota-page/use-discard-changes/use-discard-changes';
import { useHasUnsentChanges, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface DiscardChangesButtonProps {
  rotaRef: RotaRef;
}

export function DiscardChangesButton({ rotaRef }: DiscardChangesButtonProps) {
  const { t } = useTranslation();
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { ask, isAsking } = useDiscardChanges(rotaRef);

  if (!hasUnsentChanges) {
    return null;
  }

  return (
    <RotaActionButton emphasis="secondary" aria-haspopup="dialog" aria-busy={isAsking} onClick={() => ask()}>
      {isAsking && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
      {t('rota.discard.button')}
    </RotaActionButton>
  );
}
