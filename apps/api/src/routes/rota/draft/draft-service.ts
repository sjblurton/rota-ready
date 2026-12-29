import { apiErrorCode, draftEventName, weekStartOf, type DraftEvent } from '@rota-ready/shared';
import type { Logger } from 'pino';
import { DraftOutcome, RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import { replyWithEvents, type EventRun } from '#src/contracts/endpoint.js';
import type { AnswerModel, ToolCallOutcome } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { findRotaOfWeek } from '#src/modules/rotas/rota-data.js';
import { toSavedShift } from '#src/modules/shifts/shift-response.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { calendarMonthOf, countDraftsOfVenueBetween, hasDraftCover } from '#src/modules/draft/draft-limits.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import { findDraftRunInProgress, findInterruptedDraftRun, finishDraftRun, startDraftRun } from './draft-data.js';
import { createDraftBurstLimit } from '#src/routes/rota/draft/service-utils/draft-burst-limit.js';
import { PROPOSE_SHIFT_TOOL } from '#src/routes/rota/draft/service-utils/draft-prompt.js';
import { countUnmetShiftNeeds } from '#src/routes/rota/draft/service-utils/draft-unmet-shift-needs.js';
import { createSaveProposal } from '#src/routes/rota/draft/service-utils/draft-save-proposal.js';
import { promptForWeek, type DraftDepartment } from '#src/routes/rota/draft/service-utils/draft-week.js';

const DRAFT_MAX_TURNS = 3;

const DRAFT_IN_PROGRESS_FOR_MS = 10 * 60 * 1000;

const PROPOSAL_LIMIT_REPLY = 'No more Shifts can be added to this draft.';

export interface DraftServiceDependencies {
  db: Db;
  clock: Clock;
  logger: Logger;
  answerModel: AnswerModel | null;
  isAvailableFor: (venue: Pick<Venue, 'plan'>) => boolean;
  draftSettings: DraftSettings;
}

type DraftOutcomeOfArguments = { aborted: boolean; finished: boolean; stoppedEarly: boolean };

function draftOutcomeOf({ aborted, finished, stoppedEarly }: DraftOutcomeOfArguments) {
  if (aborted) {
    return DraftOutcome.stopped;
  }
  if (!finished) {
    return DraftOutcome.failed;
  }
  return stoppedEarly ? DraftOutcome.stopped_early : DraftOutcome.done;
}

type StartRunWithinLimitsArguments = {
  venue: Venue;
  userId: string;
  department: DraftDepartment;
  weekStart: string;
  retry: boolean;
  model: string;
};

type DraftArguments = {
  venue: Venue;
  userId: string;
  department: DraftDepartment;
  weekStart: string;
  request: { instructions: string | null; retry?: boolean | undefined };
};

export function createDraftService({
  db,
  clock,
  logger,
  answerModel,
  isAvailableFor,
  draftSettings,
}: DraftServiceDependencies) {
  const saveProposal = createSaveProposal({ db, clock });
  const burstLimit = createDraftBurstLimit(clock, draftSettings);

  function startRunWithinLimits({ venue, userId, department, weekStart, retry, model }: StartRunWithinLimitsArguments) {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venue.id);
      const now = clock.now();
      const inProgressAfter = new Date(now.getTime() - DRAFT_IN_PROGRESS_FOR_MS);
      if (await findDraftRunInProgress(tx, { departmentId: department.id, weekStart, startedAfter: inProgressAfter })) {
        return refuse(apiErrorCode.draft_in_progress);
      }
      const interrupted = retry
        ? await findInterruptedDraftRun(tx, { departmentId: department.id, weekStart, userId })
        : null;
      const { from, to } = calendarMonthOf(now, venue.timeZone);
      const monthlyDraftsUsed = interrupted ? 0 : await countDraftsOfVenueBetween(tx, { venueId: venue.id, from, to });
      if (monthlyDraftsUsed >= draftSettings.draftsPerMonth || !burstLimit.tryToDraft(userId)) {
        return refuse(apiErrorCode.draft_rate_limited);
      }
      const run = await startDraftRun(tx, {
        venueId: venue.id,
        departmentId: department.id,
        userId,
        weekStart: localDateColumn(weekStart),
        startedAt: now,
        model,
        retryOfId: interrupted?.id ?? null,
      });
      return found({ run });
    });
  }

  return async function draft({
    venue,
    userId,
    department,
    weekStart,
    request: { instructions, retry },
  }: DraftArguments) {
    if (!answerModel || !isAvailableFor(venue)) {
      return refuse(apiErrorCode.draft_unavailable);
    }
    const existingRota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (existingRota?.status === RotaStatus.published) {
      return refuse(apiErrorCode.rota_already_published);
    }
    const now = clock.now();
    if (weekStart <= weekStartOf(now, venue.timeZone)) {
      return refuse(apiErrorCode.shift_started);
    }
    if (!(await hasDraftCover(db, department, weekStart))) {
      return refuse(apiErrorCode.draft_needs_cover);
    }
    const { staffIdOf, staffNameOf, ...prompt } = await promptForWeek(db, {
      venue,
      department,
      weekStart,
      instructions,
    });
    const started = await startRunWithinLimits({
      venue,
      userId,
      department,
      weekStart,
      retry: retry === true,
      model: answerModel.draftModel,
    });
    if (!started.ok) {
      return started;
    }
    const { run } = started;

    const streamDraft: EventRun<DraftEvent> = async (send, signal) => {
      const tally = { shiftsAdded: 0, shiftsSkipped: 0 };
      let proposals = 0;

      async function saveEachProposal(input: unknown): Promise<ToolCallOutcome> {
        proposals += 1;
        if (proposals > draftSettings.proposalsPerDraft) {
          return { accepted: false, reply: PROPOSAL_LIMIT_REPLY, stop: true };
        }
        const saved = await saveProposal(
          { venue, userId, department, weekStart, staffIdOf, staffNameOf, draftRunId: run.id },
          input,
        );
        if (!saved.ok) {
          tally.shiftsSkipped += 1;
          send({ event: draftEventName.skipped, data: saved.skipped });
          return { accepted: false, reply: saved.reply };
        }
        tally.shiftsAdded += 1;
        send({ event: 'shift', data: toSavedShift(saved.shift, saved.rotaStatus, clock.now()) });
        return { accepted: true, reply: saved.reply };
      }

      const ending = await answerModel.callTool({
        ...prompt,
        tool: PROPOSE_SHIFT_TOOL,
        maxTurns: DRAFT_MAX_TURNS,
        signal,
        onToolCall: saveEachProposal,
      });
      const wasStoppedEarly = proposals > draftSettings.proposalsPerDraft;
      const outcome = draftOutcomeOf({ aborted: signal.aborted, finished: ending.ok, stoppedEarly: wasStoppedEarly });
      await finishDraftRun(db, { id: run.id, tokensUsed: ending.usage, data: { ...tally, outcome } });
      if (signal.aborted) {
        return;
      }
      if (ending.ok) {
        if (ending.replyError) {
          logger.warn({ err: ending.replyError }, 'Draft with AI got no reply');
        }
        const unmetShiftNeeds = await countUnmetShiftNeeds(db, { venue, department, weekStart }).catch(
          (error: unknown) => {
            logger.error({ err: error }, 'Draft with AI could not count the unmet Shift Needs');
            return null;
          },
        );
        send(
          wasStoppedEarly
            ? { event: draftEventName.stopped_early, data: { unmetShiftNeeds } }
            : { event: draftEventName.done, data: { reply: ending.reply, unmetShiftNeeds } },
        );
        return;
      }
      logger.error({ err: ending.error }, 'Draft with AI failed');
      send({ event: 'error', data: { code: apiErrorCode.draft_failed } });
    };

    return replyWithEvents(streamDraft);
  };
}

export type DraftService = ReturnType<typeof createDraftService>;
