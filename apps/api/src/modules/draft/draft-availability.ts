import { feature, planIncludes, type Plan } from '@rota-ready/shared';
import type { AnswerModel } from '#src/lib/answer-model.js';

export type DraftAvailability = (venue: { plan: Plan }) => boolean;

export function draftAvailability(answerModel: AnswerModel | null, isDraftEnabled: boolean) {
  return function isAvailableFor(venue: { plan: Plan }) {
    return isDraftEnabled && answerModel !== null && planIncludes(venue.plan, feature.draft_rota);
  };
}
