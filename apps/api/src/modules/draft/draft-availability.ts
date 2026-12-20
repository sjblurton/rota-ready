import { feature, planIncludes } from '@rota-ready/shared';
import type { Plan } from '#src/generated/prisma/client.js';
import type { AnswerModel } from '#src/lib/answer-model.js';

export type DraftAvailability = (venue: { plan: Plan }) => boolean;

export function draftAvailability(answerModel: AnswerModel | null, isDraftEnabled: boolean) {
  return function isAvailableFor(venue: { plan: Plan }) {
    return isDraftEnabled && answerModel !== null && planIncludes(venue.plan, feature.draft_rota);
  };
}
