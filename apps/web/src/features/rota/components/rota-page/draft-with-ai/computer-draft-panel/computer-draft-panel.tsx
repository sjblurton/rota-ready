import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { useDraftWithAi } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function ComputerDraftPanel({ rotaRef }: { rotaRef: RotaRef }) {
  const controls = useDraftWithAi(rotaRef);
  return <DraftWithAiPanel rotaRef={rotaRef} controls={controls} isInDialog={false} />;
}
