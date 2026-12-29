import { shiftResponse, staffLinkPageSchema, type StaffLinkPage, type StaffLinkShift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadStaffLinkPage,
  markStaffLinkShiftsSeen,
  markStaffLinkShiftStarted,
  refetchStaffLinkPage,
  replaceStaffLinkShift,
  staffLinkPageQuery,
} from './staff-link-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const TOKEN = 'token';
const { queryKey } = staffLinkPageQuery(TOKEN);

function shiftNumber(index: number): StaffLinkShift {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
    startsAt: `2030-06-0${index + 2}T17:00:00.000Z`,
    endsAt: `2030-06-0${index + 2}T22:00:00.000Z`,
    untilClose: false,
    role: 'Floor',
    departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
    department: 'Floor',
    notes: null,
    response: shiftResponse.pending,
    previous: null,
    changed: false,
    started: false,
  };
}

const first = shiftNumber(1);
const second = shiftNumber(2);
const secondMoved = { ...second, startsAt: '2030-06-04T09:00:00.000Z', endsAt: '2030-06-04T14:00:00.000Z' };
const firstAnswered = { ...first, response: shiftResponse.confirmed };

function pageWith(...shifts: StaffLinkShift[]): StaffLinkPage {
  return staffLinkPageSchema.parse({
    app: { id: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10', name: 'Red Lion', letters: 'RL' },
    firstName: 'Sam',
    venueName: 'The Red Lion',
    timeZone: 'Europe/London',
    showsDepartments: false,
    shifts,
    removedShifts: [],
  });
}

function fakeNetwork() {
  const waiting: ((response: Response) => void)[] = [];
  const fetchStub = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        waiting.push(resolve);
      }),
  );
  vi.stubGlobal('fetch', fetchStub);
  return {
    requests: () => fetchStub.mock.calls.length,
    answer: (index: number, page: StaffLinkPage) => waiting[index]?.(Response.json(page)),
    notFound: (index: number) => waiting[index]?.(Response.json({ code: 'not_found' }, { status: 404 })),
    unavailable: (index: number) => waiting[index]?.(new Response(null, { status: 503 })),
  };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

let queryClient: QueryClient;
let network: ReturnType<typeof fakeNetwork>;

function cachedShifts() {
  return queryClient.getQueryData(queryKey)?.shifts;
}

beforeEach(() => {
  queryClient = new QueryClient();
  network = fakeNetwork();
  queryClient.setQueryData(queryKey, pageWith(first, second));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('when a fetch of the Staff Link is on its way', () => {
  beforeEach(async () => {
    refetchStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
    await settle();
  });

  describe('and a Shift is answered', () => {
    beforeEach(async () => {
      await replaceStaffLinkShift(queryClient, TOKEN, firstAnswered);
      await settle();
    });

    it('asks again', () => {
      expect(network.requests()).toBe(2);
    });

    it('keeps the answer when the older fetch arrives', async () => {
      network.answer(0, pageWith(first, second));
      await settle();
      expect(cachedShifts()?.[0]).toEqual(firstAnswered);
    });

    it("shows another Shift's new times once the new fetch arrives", async () => {
      network.answer(1, pageWith(firstAnswered, secondMoved));
      await settle();
      expect(cachedShifts()?.[1]).toEqual(secondMoved);
    });

    describe('and another is answered straight after', () => {
      beforeEach(async () => {
        await markStaffLinkShiftsSeen(queryClient, TOKEN, [second.id]);
        await settle();
        network.answer(1, pageWith(firstAnswered, second));
        await settle();
      });

      it('keeps both when the fetch sent between them arrives', () => {
        expect(cachedShifts()?.map(({ response }) => response)).toEqual([
          shiftResponse.confirmed,
          shiftResponse.confirmed,
        ]);
      });

      it('asks once more', () => {
        expect(network.requests()).toBe(3);
      });
    });
  });

  describe('and a Shift turns out to have started', () => {
    beforeEach(async () => {
      await markStaffLinkShiftStarted(queryClient, TOKEN, first.id);
      network.answer(0, pageWith(first, second));
      await settle();
    });

    it('keeps it marked started when the older fetch arrives', () => {
      expect(cachedShifts()?.[0]?.started).toBe(true);
    });
  });
});

describe('when nothing is on its way as a Shift is answered', () => {
  it('does not ask again', async () => {
    await replaceStaffLinkShift(queryClient, TOKEN, firstAnswered);
    await settle();
    expect(network.requests()).toBe(0);
  });
});

describe('when a Shift that moved since it was opened has started', () => {
  it('marks the Shift as it is now, with its new times', async () => {
    queryClient.setQueryData(queryKey, pageWith(first, secondMoved));
    await markStaffLinkShiftStarted(queryClient, TOKEN, second.id);
    expect(cachedShifts()?.[1]).toEqual({ ...secondMoved, started: true });
  });
});

describe('when the Staff Link is opened again after a refresh was abandoned', () => {
  beforeEach(async () => {
    refetchStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
    await settle();
    await queryClient.cancelQueries({ queryKey });
    const opened = loadStaffLinkPage(queryClient, TOKEN);
    await settle();
    network.answer(1, pageWith(first, secondMoved));
    await opened;
  });

  it('shows the new times', () => {
    expect(cachedShifts()?.[1]).toEqual(secondMoved);
  });
});

describe('when the Staff Link turns out to be gone, and the next fetch fails another way', () => {
  let outcome: unknown;

  beforeEach(async () => {
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    const replaced = loadStaffLinkPage(queryClient, TOKEN).catch(() => undefined);
    await settle();
    network.notFound(0);
    await replaced;
    const openedAgain = loadStaffLinkPage(queryClient, TOKEN).catch((error: unknown) => error);
    await settle();
    network.unavailable(1);
    outcome = await openedAgain;
  });

  it('fails rather than showing the old Shifts', () => {
    expect(outcome).toBeInstanceOf(Error);
  });

  it('keeps none of them in memory', () => {
    expect(cachedShifts()).toBeUndefined();
  });
});
