import { beforeEach, describe, expect, it } from 'vitest';
import { i18n } from '@/i18n/i18n';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { draftProgress } from './draft-announcement';

describe.each([
  { status: draftStatus.finished, line: "Finished: 2 Shifts added, your Shift Needs couldn't be checked" },
  {
    status: draftStatus.stoppedEarly,
    line: "Stopped at the AI's limit for one draft: 2 Shifts added, your Shift Needs couldn't be checked",
  },
])('when the Shift Needs could not be counted on a $status draft', ({ status, line }) => {
  let shown: string;

  beforeEach(() => {
    const ended = {
      status,
      shiftsAdded: 2,
      skipped: [],
      reply: null,
      unmetShiftNeeds: null,
      canReadShortfalls: true,
      spokenUnmet: null,
    };
    shown = draftProgress(i18n.t, ended, null);
  });

  it('says they could not be checked', () => {
    expect(shown).toBe(line);
  });
});
