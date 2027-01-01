import { draftEventName, type DraftEvent } from '@rota-ready/shared';
import type { Logger } from 'pino';
import type { ToolCallsEnding } from '#src/lib/answer-model.js';

type SendFinishedDraftArguments = {
  logger: Logger;
  send: (event: DraftEvent) => void;
  ending: Extract<ToolCallsEnding, { ok: true }>;
  wasStoppedEarly: boolean;
};

export function sendFinishedDraft({ logger, send, ending, wasStoppedEarly }: SendFinishedDraftArguments) {
  if (ending.replyError) {
    logger.warn({ err: ending.replyError }, 'Draft with AI got no reply');
  }
  if (wasStoppedEarly) {
    send({ event: draftEventName.stopped_early, data: {} });
    return;
  }
  send({ event: draftEventName.done, data: { reply: ending.reply } });
}
