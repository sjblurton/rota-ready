import { apiErrorCode } from '@rota-ready/shared';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { askAvailability } from '#src/features/rota/ask-availability.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
import { findRotasToAskAbout } from './ask-data.js';
import { askPrompt } from './ask-prompt.js';
import { createAskRateLimit } from './ask-rate-limit.js';

export interface AskServiceDependencies {
  db: Db;
  answerModel: AnswerModel | null;
  clock: Clock;
  askSettings: AskSettings;
}

function statusOfWeek(rotas: { status: RotaStatus }[]) {
  const allPublished = rotas.length > 0 && rotas.every(({ status }) => status === RotaStatus.published);
  return allPublished ? RotaStatus.published : RotaStatus.draft;
}

export function createAskService({ db, answerModel, clock, askSettings }: AskServiceDependencies) {
  const rateLimit = createAskRateLimit(clock, askSettings);
  const isAvailableFor = askAvailability(answerModel);

  return async function ask(
    venue: Venue,
    userId: string,
    weekStart: string,
    question: string,
    signal: AbortSignal,
  ): Promise<{ ok: true; answer: AsyncIterable<string> } | Refused<'ask_unavailable' | 'ask_rate_limited'>> {
    if (!answerModel || !isAvailableFor(venue)) return refuse(apiErrorCode.ask_unavailable);
    if (!rateLimit.tryToAsk(userId)) return refuse(apiErrorCode.ask_rate_limited);
    const rotas = await findRotasToAskAbout(db, venue.id, weekStart);
    const week = {
      venue,
      weekStart,
      status: statusOfWeek(rotas),
      shifts: rotas.flatMap(({ shifts }) => shifts).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
    };
    return { ok: true, answer: answerModel.streamAnswer({ ...askPrompt(week, question), signal }) };
  };
}

export type AskService = ReturnType<typeof createAskService>;
