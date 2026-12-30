import { beforeEach, describe, expect, it } from 'vitest';
import { i18n } from '@/i18n/i18n';
import { draftProgress } from './draft-announcement';

describe.each([
  { status: 'finished', line: "Finished: 2 Shifts added, your Shift Needs couldn't be checked" },
  {
    status: 'stoppedEarly',
    line: "Stopped at the AI's limit for one draft: 2 Shifts added, your Shift Needs couldn't be checked",
  },
] as const)('when the Shift Needs could not be counted on a $status draft', ({ status, line }) => {
  let shown: string;

  beforeEach(() => {
    shown = draftProgress(i18n.t, { status, shiftsAdded: 2, skipped: [], reply: null, unmetShiftNeeds: null });
  });

  it('says they could not be checked', () => {
    expect(shown).toBe(line);
  });
});
