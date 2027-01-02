import {
  apiErrorCode,
  draftEventName,
  weekStartOf,
  type DraftEvent,
  rotaStatus,
  type MemberRole,
} from '@rota-ready/shared';
import type { Logger } from 'pino';
import { DraftOutcome, type Venue } from '#src/generated/prisma/client.js';
import { replyWithEvents, type EventRun } from '#src/contracts/endpoint.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { found, refuse } from '#src/lib/service-result.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { findRotaOfWeek } from '#src/modules/rotas/rota-data.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import {
  calendarMonthOf,
  countDraftsOfVenueBetween,
  DRAFT_IN_PROGRESS_FOR_MS,
  findDraftRunInProgress,
  hasDraftCover,
} from '#src/modules/draft/draft-limits.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import { findInterruptedDraftRun, finishDraftRun, startDraftRun } from './draft-data.js';
import { createDraftBurstLimit } from '#src/routes/rota/draft/service-utils/draft-burst-limit.js';
import { PROPOSE_SHIFT_TOOL } from '#src/routes/rota/draft/service-utils/draft-prompt.js';
import { sendFinishedDraft } from '#src/routes/rota/draft/service-utils/draft-ending.js';
import { createDraftProposals } from '#src/routes/rota/draft/service-utils/draft-proposals.js';
import { createSaveProposal } from '#src/routes/rota/draft/service-utils/draft-save-proposal.js';
import { promptForWeek, type DraftDepartment } from '#src/routes/rota/draft/service-utils/draft-week.js';

const DRAFT_MAX_TURNS = 3;

export interface DraftServiceDependencies {
  db: Db;
  clock: Clock;
  logger: Logger;
  answerModel: AnswerModel | null;
  isAvailableFor: (venue: Pick<Venue, 'plan'>) => boolean;
  draftSettings: DraftSettings;
  bankHolidays: BankHolidayService;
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
  role: MemberRole;
};

export function createDraftService({
  db,
  clock,
  logger,
  answerModel,
  isAvailableFor,
  draftSettings,
  bankHolidays,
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
    role,
  }: DraftArguments) {
    if (!answerModel || !isAvailableFor(venue)) {
      return refuse(apiErrorCode.draft_unavailable);
    }
    const existingRota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (existingRota?.status === rotaStatus.published) {
      return refuse(apiErrorCode.rota_already_published);
    }
    const now = clock.now();
    if (weekStart <= weekStartOf(now, venue.timeZone)) {
      return refuse(apiErrorCode.shift_started);
    }
    if (!(await hasDraftCover(db, department, weekStart))) {
      return refuse(apiErrorCode.draft_needs_cover);
    }
    const { staffIdOf, staffNameOf, shiftNeeds, ...prompt } = await promptForWeek(
      { db, clock, bankHolidays },
      { venue, department, weekStart, instructions, asked: { role, userId } },
    );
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
    const proposalContext = {
      venue,
      userId,
      department,
      weekStart,
      staffIdOf,
      staffNameOf,
      shiftNeeds,
      draftRunId: run.id,
    };

    const streamDraft: EventRun<DraftEvent> = async (send, signal) => {
      const proposals = createDraftProposals({
        saveProposal,
        context: proposalContext,
        proposalLimit: draftSettings.proposalsPerDraft,
        clock,
        send,
      });
      const ending = await answerModel.callTool({
        ...prompt,
        tool: PROPOSE_SHIFT_TOOL,
        maxTurns: DRAFT_MAX_TURNS,
        signal,
        onToolCall: proposals.onToolCall,
      });
      const wasStoppedEarly = proposals.wentOverLimit();
      const outcome = draftOutcomeOf({ aborted: signal.aborted, finished: ending.ok, stoppedEarly: wasStoppedEarly });
      await finishDraftRun(db, { id: run.id, tokensUsed: ending.usage, data: { ...proposals.tally, outcome } });
      if (signal.aborted) {
        return;
      }
      if (!ending.ok) {
        logger.error({ err: ending.error }, 'Draft with AI failed');
        send({ event: draftEventName.error, data: { code: apiErrorCode.draft_failed } });
        return;
      }
      await sendFinishedDraft({ db, logger, send, ending, wasStoppedEarly, venue, department, weekStart });
    };

    return replyWithEvents(streamDraft);
  };
}

export type DraftService = ReturnType<typeof createDraftService>;
