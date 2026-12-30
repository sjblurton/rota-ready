import { draftEventName, type DraftEvent } from '@rota-ready/shared';
import type { ToolCallOutcome } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import { toSavedShift } from '#src/modules/shifts/shift-response.js';
import type { createSaveProposal } from './draft-save-proposal.js';

const PROPOSAL_LIMIT_REPLY = 'No more Shifts can be added to this draft.';

type SaveProposal = ReturnType<typeof createSaveProposal>;

type CreateDraftProposalsArguments = {
  saveProposal: SaveProposal;
  context: Parameters<SaveProposal>[0];
  proposalLimit: number;
  clock: Clock;
  send: (event: DraftEvent) => void;
};

export function createDraftProposals({
  saveProposal,
  context,
  proposalLimit,
  clock,
  send,
}: CreateDraftProposalsArguments) {
  const tally = { shiftsAdded: 0, shiftsSkipped: 0 };
  let proposals = 0;

  function wentOverLimit() {
    return proposals > proposalLimit;
  }

  async function onToolCall(input: unknown): Promise<ToolCallOutcome> {
    proposals += 1;
    if (wentOverLimit()) {
      return { accepted: false, reply: PROPOSAL_LIMIT_REPLY, stop: true };
    }
    const saved = await saveProposal(context, input);
    if (!saved.ok) {
      tally.shiftsSkipped += 1;
      send({ event: draftEventName.skipped, data: saved.skipped });
      return { accepted: false, reply: saved.reply };
    }
    tally.shiftsAdded += 1;
    send({ event: draftEventName.shift, data: toSavedShift(saved.shift, saved.rotaStatus, clock.now()) });
    return { accepted: true, reply: saved.reply };
  }

  return { onToolCall, wentOverLimit, tally };
}
