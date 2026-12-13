import { feature, planIncludes } from '@rota-ready/shared';
import type { Plan } from '#src/generated/prisma/client.js';
import type { AnswerModel } from '#src/lib/answer-model.js';

export function askAvailability(answerModel: AnswerModel | null) {
  return function isAvailableFor(venue: { plan: Plan }) {
    return answerModel !== null && planIncludes(venue.plan, feature.ask_about_this_week);
  };
}
