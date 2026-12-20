import { rotaStatus } from '@rota-ready/shared';

interface CanDraftWithAiInput {
  weekStarted: boolean;
  planAllowsDraft: boolean;
  status: string;
}

export function canDraftWithAi({ weekStarted, planAllowsDraft, status }: CanDraftWithAiInput) {
  return !weekStarted && planAllowsDraft && status === rotaStatus.draft;
}
