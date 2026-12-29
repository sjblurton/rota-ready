import { staffLinkPageSchema } from '@rota-ready/shared';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadStaffLinkPage,
  refetchChangedStaffLinkPage,
  refetchStaffLinkPage,
  resetStaffLinkPage,
  staffLinkPageQuery,
} from './staff-link-queries';
import { storedStaffShifts, storeStaffShifts } from './stored-staff-shifts/stored-staff-shifts';
import { doubtShifts, isLateToConfirm, shiftsDoubtedAt } from '@/features/staff-links/utils/shifts-doubt/shifts-doubt';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const TOKEN = 'token';
const { queryKey } = staffLinkPageQuery(TOKEN);
const OPENED_AT = Date.parse('2030-06-01T12:00:00.000Z');
const A_NIGHT = 12 * 60 * 60 * 1000;

const page = staffLinkPageSchema.parse({
  app: { id: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10', name: 'Red Lion', letters: 'RL' },
  firstName: 'Sam',
  venueName: 'The Red Lion',
  timeZone: 'Europe/London',
  showsDepartments: false,
  shifts: [],
  removedShifts: [],
});

const kept = new Map<string, string>();
const phoneStorage = Object.defineProperties(
  { [`rota-ready:staff-app-token:${page.app.id}`]: TOKEN },
  {
    getItem: { value: (key: string) => (key.includes('staff-app-token') ? TOKEN : (kept.get(key) ?? null)) },
    setItem: { value: (key: string, value: string) => kept.set(key, value) },
    removeItem: { value: (key: string) => kept.delete(key) },
  },
);

let queryClient: QueryClient;
let answers: (() => Response)[];

function answerWith(response: () => Response) {
  answers.push(response);
}

function theShifts() {
  return Response.json(page);
}

function notFound() {
  return Response.json({ code: 'not_found' }, { status: 404 });
}

function failed() {
  return Response.json({ code: 'internal' }, { status: 500 });
}

function inMemory() {
  return queryClient.getQueryData(queryKey);
}

function confirmedAt() {
  return queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
}

function onThePhone() {
  return storedStaffShifts(TOKEN, new Date(OPENED_AT))?.loadedAt;
}

function isNoticeDue() {
  return isLateToConfirm({ confirmedAt: confirmedAt(), doubtedAt: shiftsDoubtedAt(), now: OPENED_AT + 2 * A_NIGHT });
}

async function open() {
  await loadStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(0);
  doubtShifts();
  vi.setSystemTime(OPENED_AT);
  vi.stubGlobal('localStorage', phoneStorage);
  vi.stubGlobal('document', { visibilityState: 'hidden' });
  answers = [];
  vi.stubGlobal('fetch', () => {
    const answer = answers.shift();
    return answer ? Promise.resolve(answer()) : new Promise<Response>(() => undefined);
  });
  queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
});

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  queryClient.clear();
  kept.clear();
});

describe('when the Staff Link is loaded for the first time', () => {
  beforeEach(async () => {
    answerWith(theShifts);
    await open();
  });

  it('has the Shifts in memory and on the phone, with no notice', () => {
    expect([inMemory(), onThePhone(), isNoticeDue()]).toEqual([page, OPENED_AT, false]);
  });

  describe('and is looked at again the next morning', () => {
    beforeEach(() => {
      vi.setSystemTime(OPENED_AT + A_NIGHT);
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    it('keeps them and says when they loaded', () => {
      expect([inMemory(), onThePhone(), isNoticeDue()]).toEqual([page, OPENED_AT, true]);
    });

    describe('and Rota Ready then confirms them', () => {
      beforeEach(async () => {
        answerWith(theShifts);
        await refetchStaffLinkPage(queryClient, TOKEN);
      });

      it('takes the notice away', () => {
        expect([onThePhone(), isNoticeDue()]).toEqual([OPENED_AT + A_NIGHT, false]);
      });
    });
  });

  describe('and the signal goes', () => {
    beforeEach(() => {
      vi.setSystemTime(OPENED_AT + 1000);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });

    it('says when they loaded until Rota Ready confirms them', () => {
      expect([inMemory(), isNoticeDue()]).toEqual([page, true]);
    });
  });

  describe('and is left and come back to while Rota Ready answers with an error', () => {
    beforeEach(async () => {
      vi.setSystemTime(OPENED_AT + 1000);
      answerWith(failed);
      answerWith(failed);
      answerWith(failed);
      answerWith(failed);
      await open();
    });

    it('keeps the Shifts and says when they loaded', () => {
      expect([inMemory(), onThePhone(), isNoticeDue()]).toEqual([page, OPENED_AT, true]);
    });
  });

  describe('and Rota Ready says a Shift has changed but cannot send the new one', () => {
    beforeEach(async () => {
      vi.setSystemTime(OPENED_AT + 1000);
      answerWith(failed);
      await refetchChangedStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
    });

    it('keeps the Shifts and says when they loaded', () => {
      expect([inMemory(), onThePhone(), isNoticeDue()]).toEqual([page, OPENED_AT, true]);
    });

    describe('and the page is then thrown away for a reload', () => {
      beforeEach(() => {
        void resetStaffLinkPage(queryClient, TOKEN);
      });

      it('leaves nothing in memory or on the phone', () => {
        expect([inMemory(), onThePhone()]).toEqual([undefined, undefined]);
      });
    });
  });

  describe('and the Staff Link turns out to be gone', () => {
    beforeEach(async () => {
      answerWith(notFound);
      await refetchStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
    });

    it('leaves nothing in memory or on the phone', () => {
      expect([inMemory(), onThePhone()]).toEqual([undefined, undefined]);
    });
  });
});

describe('when the Staff Link is opened after a night, with the Shifts on the phone and nothing answering', () => {
  beforeEach(async () => {
    storeStaffShifts({ page, loadedAt: OPENED_AT - A_NIGHT });
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const opened = open();
    await vi.advanceTimersByTimeAsync(3000);
    await opened;
  });

  it('shows the stored Shifts and says when they loaded', () => {
    expect([inMemory(), onThePhone(), isNoticeDue()]).toEqual([page, OPENED_AT - A_NIGHT, true]);
  });
});
