import { rotaStatus } from '@rota-ready/shared';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export const publishBlockNoteId = 'publish-block-note';

const noteKeys = {
  drafting: 'rota.publish.waitForDraft',
  noShifts: 'rota.publish.addAShift',
} as const;

export function usePublishBlock(rotaRef: RotaRef) {
  const isDrafting = useRotaDraft().controls.state.status === draftStatus.drafting;
  const { status, shifts } = useRotaWeek(rotaRef);

  if (status === rotaStatus.published) {
    return { isBlocked: false, noteKey: null } as const;
  }
  if (isDrafting) {
    return { isBlocked: true, noteKey: noteKeys.drafting } as const;
  }
  if (shifts.length === 0) {
    return { isBlocked: true, noteKey: noteKeys.noShifts } as const;
  }
  return { isBlocked: false, noteKey: null } as const;
}
