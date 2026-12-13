import { apiErrorCode, draftEventName, weekStartOf, type DraftEvent } from '@rota-ready/shared';
import type { Logger } from 'pino';
import { DraftOutcome, RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import { replyWithEvents, type EventRun } from '#src/contracts/endpoint.js';
import type { AnswerModel, ToolCallOutcome } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { findRotaOfWeek } from '#src/modules/rotas/rota-data.js';
import { toSavedShift } from '#src/modules/shifts/shift-response.js';
import { finishDraftRun, startDraftRun } from './draft-data.js';
import { PROPOSE_SHIFT_TOOL } from './draft-prompt.js';
import { createSaveProposal } from './draft-save-proposal.js';
import { promptForWeek, type DraftDepartment } from './draft-week.js';

const DRAFT_MAX_TURNS = 3;

const ADDED = 'Added.';

export interface DraftServiceDependencies {
  db: Db;
  clock: Clock;
  logger: Logger;
  answerModel: AnswerModel | null;
  isAvailableFor: (venue: Pick<Venue, 'plan'>) => boolean;
}

export function createDraftService({ db, clock, logger, answerModel, isAvailableFor }: DraftServiceDependencies) {
  const saveProposal = createSaveProposal({ db, clock });

  return async function draft(
    venue: Venue,
    userId: string,
    department: DraftDepartment,
    weekStart: string,
    { instructions }: { instructions: string | null },
  ) {
    if (!answerModel || !isAvailableFor(venue)) return refuse(apiErrorCode.draft_unavailable);
    if ((await findRotaOfWeek(db, department.id, weekStart))?.status === RotaStatus.published) {
      return refuse(apiErrorCode.rota_already_published);
    }
    const now = clock.now();
    if (weekStart <= weekStartOf(now, venue.timeZone)) return refuse(apiErrorCode.shift_started);
    const { staffIdOf, staffNameOf, ...prompt } = await promptForWeek(db, venue, department, weekStart, instructions);
    const run = await startDraftRun(db, {
      venueId: venue.id,
      departmentId: department.id,
      userId,
      weekStart: localDateColumn(weekStart),
      startedAt: now,
      model: answerModel.draftModel,
    });

    const streamDraft: EventRun<DraftEvent> = async (send, signal) => {
      const tally = { shiftsAdded: 0, shiftsSkipped: 0 };

      async function saveEachProposal(input: unknown): Promise<ToolCallOutcome> {
        const saved = await saveProposal(
          { venue, department, weekStart, staffIdOf, staffNameOf, draftRunId: run.id },
          input,
        );
        if (!saved.ok) {
          tally.shiftsSkipped += 1;
          send({ event: draftEventName.skipped, data: saved.skipped });
          return { accepted: false, reply: saved.reply };
        }
        tally.shiftsAdded += 1;
        send({ event: 'shift', data: toSavedShift(saved.shift, saved.rotaStatus, clock.now()) });
        return { accepted: true, reply: ADDED };
      }

      const ending = await answerModel.callTool({
        ...prompt,
        tool: PROPOSE_SHIFT_TOOL,
        maxTurns: DRAFT_MAX_TURNS,
        signal,
        onToolCall: saveEachProposal,
      });
      const outcome = signal.aborted ? DraftOutcome.stopped : ending.ok ? DraftOutcome.done : DraftOutcome.failed;
      await finishDraftRun(db, run.id, ending.usage, { ...tally, outcome });
      if (signal.aborted) return;
      if (ending.ok) {
        send({ event: 'done', data: {} });
        return;
      }
      logger.error({ err: ending.error }, 'Draft with AI failed');
      send({ event: 'error', data: { code: apiErrorCode.draft_failed } });
    };

    return replyWithEvents(streamDraft);
  };
}

export type DraftService = ReturnType<typeof createDraftService>;
