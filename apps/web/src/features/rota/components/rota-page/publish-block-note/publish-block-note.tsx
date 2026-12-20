import { useTranslation } from 'react-i18next';
import {
  publishBlockNoteId,
  usePublishBlock,
} from '@/features/rota/components/rota-page/use-publish-block/use-publish-block';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface PublishBlockNoteProps {
  rotaRef: RotaRef;
}

export function PublishBlockNote({ rotaRef }: PublishBlockNoteProps) {
  const { t } = useTranslation();
  const { noteKey } = usePublishBlock(rotaRef);

  if (!noteKey) {
    return null;
  }
  return (
    <p id={publishBlockNoteId} className="text-sm text-muted-foreground">
      {t(noteKey)}
    </p>
  );
}
