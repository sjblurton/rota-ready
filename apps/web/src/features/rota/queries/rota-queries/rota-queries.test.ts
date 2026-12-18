import { rotaSchema, rotaStatus, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addRowToRota,
  addShiftToRota,
  markRotaPublished,
  refetchRota,
  rotaQuery,
  savedRotaQuery,
  type RotaRef,
} from './rota-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};
const queryKey = rotaQuery(rotaRef).queryKey;
const samId = '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10';

function rotaWith(shifts: Shift[], status: Rota['status'] = rotaStatus.published) {
  return rotaSchema.parse({
    weekStart: rotaRef.weekStart,
    status,
    rows: [{ staffMemberId: samId }],
    shifts,
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: { dates: [], everyWeek: [] },
    closes: [],
  });
}

function shiftNumber(index: number): Shift {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
    staffMemberId: samId,
    startsAt: '2027-01-05T09:00:00.000Z',
    endsAt: '2027-01-05T17:00:00.000Z',
    untilClose: false,
    roleId: '5d3e9b1a-2c7f-4b88-8e11-4f0a6c9d7b22',
    role: 'Floor',
    departmentId: rotaRef.departmentId,
    notes: null,
    response: 'pending',
    declineReason: null,
    started: false,
    changed: false,
    noCloseTime: false,
  } as unknown as Shift;
}

const first = shiftNumber(1);
const second = shiftNumber(2);

function fakeNetwork() {
  const waiting: { respond: (response: Response) => void }[] = [];
  const fetchStub = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        waiting.push({ respond: resolve });
      }),
  );
  vi.stubGlobal('fetch', fetchStub);
  return {
    requests: () => fetchStub.mock.calls.length,
    answer: (index: number, rota: Rota) => waiting[index]?.respond(Response.json(rota)),
    fail: (index: number) => waiting[index]?.respond(Response.json({ code: 'not_found' }, { status: 404 })),
  };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

function cachedShifts(queryClient: QueryClient) {
  return queryClient.getQueryData(queryKey)?.shifts;
}

let queryClient: QueryClient;
let network: ReturnType<typeof fakeNetwork>;

beforeEach(() => {
  queryClient = new QueryClient();
  network = fakeNetwork();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('when a refetch is in flight as the Owner adds a Shift', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    refetchRota(queryClient, rotaRef);
    await settle();
    addShiftToRota(queryClient, rotaRef, first);
  });

  it('shows the Shift straight away', () => {
    expect(cachedShifts(queryClient)).toEqual([first]);
  });

  describe('and the older answer arrives', () => {
    beforeEach(async () => {
      network.answer(0, rotaWith([]));
      await settle();
    });

    it('keeps the Shift in the cache', () => {
      expect(cachedShifts(queryClient)).toEqual([first]);
    });

    it('asks again', () => {
      expect(network.requests()).toBe(2);
    });

    describe('and the second answer arrives', () => {
      beforeEach(async () => {
        network.answer(1, rotaWith([first]));
        await settle();
      });

      it('holds the answer that includes the Shift', () => {
        expect(cachedShifts(queryClient)).toEqual([first]);
      });

      it('ends idle after two requests', () => {
        expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
        expect(network.requests()).toBe(2);
      });
    });

    describe('and the second request fails', () => {
      beforeEach(async () => {
        network.fail(1);
        await settle();
      });

      it('keeps the Shift on screen', () => {
        expect(cachedShifts(queryClient)).toEqual([first]);
      });

      it('ends idle', () => {
        expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
      });
    });
  });
});

describe('when a refetch is in flight as the Owner makes two quick edits', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    refetchRota(queryClient, rotaRef);
    await settle();
    addShiftToRota(queryClient, rotaRef, first);
    addShiftToRota(queryClient, rotaRef, second);
    network.answer(0, rotaWith([]));
    await settle();
  });

  it('keeps both Shifts while the second request runs', () => {
    expect(cachedShifts(queryClient)).toEqual([first, second]);
  });

  describe('and the second request answers', () => {
    beforeEach(async () => {
      network.answer(1, rotaWith([first, second]));
      await settle();
    });

    it('holds both Shifts', () => {
      expect(cachedShifts(queryClient)).toEqual([first, second]);
    });

    it('made one replacement request, not one per edit', () => {
      expect(network.requests()).toBe(2);
    });
  });
});

describe('when a Draft is Published during a refetch', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([], rotaStatus.draft));
    refetchRota(queryClient, rotaRef);
    await settle();
    markRotaPublished(queryClient, rotaRef);
    network.answer(0, rotaWith([], rotaStatus.draft));
    await settle();
  });

  it('never goes back to a Draft', () => {
    expect(queryClient.getQueryData(queryKey)?.status).toBe(rotaStatus.published);
  });
});

describe('when the Rota is loading for the first time as a row is added', () => {
  let loaded: Rota | undefined;
  let failure: unknown;

  beforeEach(async () => {
    const loading = queryClient
      .query(savedRotaQuery(rotaRef))
      .then((rota) => (loaded = rota))
      .catch((error: unknown) => (failure = error));
    await settle();
    addRowToRota(queryClient, rotaRef, samId);
    network.answer(0, rotaWith([]));
    await loading;
  });

  it('loads the Rota', () => {
    expect(failure).toBeUndefined();
    expect(loaded?.rows).toEqual([{ staffMemberId: samId }]);
  });

  it('asks once and ends idle', () => {
    expect(network.requests()).toBe(1);
    expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
  });
});
