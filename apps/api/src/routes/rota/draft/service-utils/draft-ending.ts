import { draftEventName, type DraftEvent } from '@rota-ready/shared';
import type { Logger } from 'pino';
import type { ToolCallsEnding } from '#src/lib/answer-model.js';
import type { Db } from '#src/lib/db.js';
import { countUnmetShiftNeeds } from './draft-unmet-shift-needs.js';

type CountUnmetOrNullArguments = { logger: Logger } & Parameters<typeof countUnmetShiftNeeds>[1];

type SendFinishedDraftArguments = CountUnmetOrNullArguments & {
  db: Db;
  send: (event: DraftEvent) => void;
  ending: Extract<ToolCallsEnding, { ok: true }>;
  wasStoppedEarly: boolean;
};

function warnIfNoReply(logger: Logger, replyError: unknown) {
  if (replyError) {
    logger.warn({ err: replyError }, 'Draft with AI got no reply');
  }
}

async function countUnmetOrNull(db: Db, { logger, ...week }: CountUnmetOrNullArguments) {
  return countUnmetShiftNeeds(db, week).catch((error: unknown) => {
    logger.error({ err: error }, 'Draft with AI could not count the unmet Shift Needs');
    return null;
  });
}

export async function sendFinishedDraft({
  db,
  send,
  ending,
  wasStoppedEarly,
  ...countArguments
}: SendFinishedDraftArguments) {
  warnIfNoReply(countArguments.logger, ending.replyError);
  const unmetShiftNeeds = await countUnmetOrNull(db, countArguments);
  if (wasStoppedEarly) {
    send({ event: draftEventName.stopped_early, data: { unmetShiftNeeds } });
    return;
  }
  send({ event: draftEventName.done, data: { reply: ending.reply, unmetShiftNeeds } });
}
