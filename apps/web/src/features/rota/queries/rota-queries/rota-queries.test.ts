import { rotaSchema, rotaStatus, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addRowToRota,
  addShiftToRota,
  markRotaPublished,
  removeRowFromRota,
  removeShiftFromRota,
  replaceShiftInRota,
  forgetOtherRotas,
  forgetRota,
  forgetRotas,
  refetchOrForgetRota,
  refetchRota,
  rotaQuery,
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
    version: 1,
    staffMemberId: samId,
    startsAt: '2027-01-05T09:00:00.000Z',
    endsAt: '2027-01-05T17:00:00.000Z',
    untilClose: false,
    roleId: '5d3e9b1a-2c7f-4b88-8e11-4f0a6c9d7b22',
    role: 'Floor',
    departmentId: rotaRef.departmentId,
    notes: null,
    response: 'pending',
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

describe('when a drafted Shift arrives after a refetch already brought it', () => {
  beforeEach(() => {
    queryClient.setQueryData(queryKey, rotaWith([first, second], rotaStatus.draft));
    addShiftToRota(queryClient, rotaRef, first);
  });

  it('lists it once, in its place', () => {
    expect(cachedShifts(queryClient)).toEqual([first, second]);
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
    await markRotaPublished(queryClient, rotaRef);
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
      .query(rotaQuery(rotaRef))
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

describe('when the cache is cleared during a refetch', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    refetchRota(queryClient, rotaRef);
    await settle();
    queryClient.clear();
    network.answer(0, rotaWith([]));
    await settle();
  });

  it('does not ask again', () => {
    expect(network.requests()).toBe(1);
  });
});

describe.each([rotaStatus.published, rotaStatus.draft])(
  'when a %s Rota is refetched again during a refetch',
  (status) => {
    beforeEach(async () => {
      queryClient.setQueryData(queryKey, rotaWith([], status));
      refetchRota(queryClient, rotaRef);
      await settle();
      refetchRota(queryClient, rotaRef);
      await settle();
    });

    it('asks again', () => {
      expect(network.requests()).toBe(2);
    });

    describe('and the answer from before the second call arrives', () => {
      beforeEach(async () => {
        network.answer(0, rotaWith([first], status));
        await settle();
      });

      it('does not show it', () => {
        expect(cachedShifts(queryClient)).toEqual([]);
      });

      describe('and the answer to the second call arrives', () => {
        beforeEach(async () => {
          network.answer(1, rotaWith([second], status));
          await settle();
        });

        it('ends with the newer answer', () => {
          expect(cachedShifts(queryClient)).toEqual([second]);
        });

        it('ends idle without further requests', () => {
          expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
          expect(network.requests()).toBe(2);
        });
      });
    });
  },
);

describe('when the shown Rotas are forgotten during a refetch', () => {
  let stopShowing: () => void;

  afterEach(() => {
    stopShowing();
  });

  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    stopShowing = new QueryObserver(queryClient, rotaQuery(rotaRef)).subscribe(() => undefined);
    refetchRota(queryClient, rotaRef);
    await settle();
    forgetRotas(queryClient, rotaRef.venueId);
    await settle();
    network.answer(0, rotaWith([first]));
    network.answer(1, rotaWith([second]));
    await settle();
  });

  it('ends with the answer to the later request', () => {
    expect(cachedShifts(queryClient)).toEqual([second]);
  });
});

describe('when a refetch is called during the first load', () => {
  let loaded: Rota | undefined;
  let failure: unknown;

  beforeEach(async () => {
    const loading = queryClient
      .query(rotaQuery(rotaRef))
      .then((rota) => (loaded = rota))
      .catch((error: unknown) => (failure = error));
    await settle();
    refetchRota(queryClient, rotaRef);
    await settle();
    network.answer(0, rotaWith([first]));
    await loading;
    await settle();
  });

  it('still resolves the load', () => {
    expect(failure).toBeUndefined();
    expect(loaded?.shifts).toEqual([first]);
  });

  it('ends idle', () => {
    expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
  });
});

describe('when many Shifts are streamed into a Draft during one refetch', () => {
  const streamed = [1, 2, 3, 4, 5].map(shiftNumber);

  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([], rotaStatus.draft));
    refetchRota(queryClient, rotaRef);
    await settle();
    for (const shift of streamed) {
      addShiftToRota(queryClient, rotaRef, shift);
    }
  });

  it('shows every Shift as they arrive', () => {
    expect(cachedShifts(queryClient)).toEqual(streamed);
  });

  describe('and the older answer arrives', () => {
    beforeEach(async () => {
      network.answer(0, rotaWith([], rotaStatus.draft));
      await settle();
    });

    it('keeps every Shift', () => {
      expect(cachedShifts(queryClient)).toEqual(streamed);
    });

    describe('and the second answer arrives', () => {
      beforeEach(async () => {
        network.answer(1, rotaWith(streamed, rotaStatus.draft));
        await settle();
      });

      it('keeps every Shift', () => {
        expect(cachedShifts(queryClient)).toEqual(streamed);
      });

      it('made two requests for five Shifts', () => {
        expect(network.requests()).toBe(2);
      });
    });
  });
});

describe('when a refetch is replaced by a newer one and the Owner then edits', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    refetchRota(queryClient, rotaRef);
    await settle();
    refetchRota(queryClient, rotaRef);
    await settle();
    addShiftToRota(queryClient, rotaRef, first);
  });

  describe('and the replaced request answers, asks once more and is answered', () => {
    beforeEach(async () => {
      network.answer(0, rotaWith([]));
      await settle();
      network.answer(2, rotaWith([]));
      await settle();
    });

    it('never lets its answers into the cache', () => {
      expect(cachedShifts(queryClient)).toEqual([first]);
    });

    it('ends after one extra request', () => {
      expect(network.requests()).toBe(3);
    });

    describe('and the newer request answers and asks again', () => {
      beforeEach(async () => {
        network.answer(1, rotaWith([]));
        await settle();
        network.answer(3, rotaWith([first]));
        await settle();
      });

      it('ends with the Shift', () => {
        expect(cachedShifts(queryClient)).toEqual([first]);
      });

      it('ends idle', () => {
        expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
      });
    });
  });
});

describe('when the last observer of a Draft leaves before its refetch answers', () => {
  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([], rotaStatus.draft));
    const stopShowing = new QueryObserver(queryClient, rotaQuery(rotaRef)).subscribe(() => undefined);
    addShiftToRota(queryClient, rotaRef, first);
    refetchRota(queryClient, rotaRef);
    await settle();
    stopShowing();
    network.answer(0, { ...rotaWith([first], rotaStatus.draft), closedDates: ['2027-01-06'] });
    await settle();
  });

  it('keeps the edit', () => {
    expect(cachedShifts(queryClient)).toEqual([first]);
  });

  it('brings the new answer in', () => {
    expect(queryClient.getQueryData(queryKey)?.closedDates).toEqual(['2027-01-06']);
  });
});

describe('when a Staff Member is added and the Owner then puts them on a shown Rota', () => {
  const kimId = '3c8e5f1a-7b2d-4c90-8a64-1d9e0f2b7c33';
  let stopShowing: () => void;

  afterEach(() => {
    stopShowing();
  });

  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    stopShowing = new QueryObserver(queryClient, rotaQuery(rotaRef)).subscribe(() => undefined);
    forgetRotas(queryClient, rotaRef.venueId);
    await settle();
    addRowToRota(queryClient, rotaRef, kimId);
    network.answer(0, rotaWith([]));
    await settle();
  });

  it('asks again, since the answer was sent before the row was saved', () => {
    expect(network.requests()).toBe(2);
  });

  it('keeps Kim on the Rota while the later answer is awaited', () => {
    expect(queryClient.getQueryData(queryKey)?.rows).toContainEqual({ staffMemberId: kimId });
  });

  describe('and the later answer arrives with Kim on it', () => {
    beforeEach(async () => {
      network.answer(1, { ...rotaWith([]), rows: [{ staffMemberId: samId }, { staffMemberId: kimId }] });
      await settle();
    });

    it('lists Kim', () => {
      expect(queryClient.getQueryData(queryKey)?.rows).toContainEqual({ staffMemberId: kimId });
    });
  });
});

describe('when the Owner changes Week while a write is saving', () => {
  const otherRef: RotaRef = { ...rotaRef, weekStart: '2027-01-11' };
  const inactiveRef: RotaRef = { ...rotaRef, weekStart: '2027-01-18' };
  let stopShowing: () => void;

  afterEach(() => {
    stopShowing();
  });

  beforeEach(async () => {
    queryClient.setQueryData(queryKey, rotaWith([]));
    queryClient.setQueryData(rotaQuery(otherRef).queryKey, rotaWith([]));
    queryClient.setQueryData(rotaQuery(inactiveRef).queryKey, rotaWith([]));
    stopShowing = new QueryObserver(queryClient, rotaQuery(otherRef)).subscribe(() => undefined);
    forgetOtherRotas(queryClient, rotaRef);
    await settle();
  });

  it('keeps the Rota now on screen and asks for it again', () => {
    expect([queryClient.getQueryData(rotaQuery(otherRef).queryKey) !== undefined, network.requests()]).toEqual([
      true,
      1,
    ]);
  });

  it('forgets a Week nobody is looking at', () => {
    expect(queryClient.getQueryData(rotaQuery(inactiveRef).queryKey)).toBeUndefined();
  });

  it("keeps the write's own Rota", () => {
    expect(queryClient.getQueryData(queryKey)).toBeDefined();
  });
});

describe.each([
  ['forgetRotas', () => forgetRotas(queryClient, rotaRef.venueId)],
  ['forgetOtherRotas', () => forgetOtherRotas(queryClient, { ...rotaRef, weekStart: '2027-01-25' })],
])('when %s runs while the route loader is still fetching a Week', (_name, forget) => {
  let loaded: Promise<Rota>;
  let outcome: PromiseSettledResult<Rota>;

  beforeEach(async () => {
    loaded = queryClient.query(rotaQuery(rotaRef));
    await settle();
    forget();
    network.answer(0, rotaWith([]));
    [outcome] = await Promise.allSettled([loaded]);
    await settle();
  });

  it('lets the loader resolve', () => {
    expect(outcome.status).toBe('fulfilled');
  });

  it('asks again once the first answer is in', () => {
    expect(network.requests()).toBe(2);
  });

  it('ends with the answer read after the write', async () => {
    network.answer(1, rotaWith([first]));
    await settle();
    expect(cachedShifts(queryClient)).toEqual([first]);
  });
});

const shownHours = (queryClient: QueryClient) => queryClient.getQueryData(queryKey)?.hours[0]?.workedMinutes;

describe('when a drafted Shift is added to a Rota that shows hours', () => {
  const longer: Shift = { ...first, endsAt: '2027-01-05T18:00:00.000Z' };

  beforeEach(() => {
    queryClient.setQueryData(queryKey, {
      ...rotaWith([]),
      hours: [{ staffMemberId: samId, workedMinutes: 120, targetMinutes: null, maximumMinutes: null }],
    });
  });

  it('adds the Shift to the 2 hours Sam already works in another Department', () => {
    addShiftToRota(queryClient, rotaRef, first);
    expect(shownHours(queryClient)).toBe(120 + 480);
  });

  it('counts a Shift once when it arrives again with other times', () => {
    addShiftToRota(queryClient, rotaRef, first);
    addShiftToRota(queryClient, rotaRef, longer);
    expect(shownHours(queryClient)).toBe(120 + 540);
  });
});

describe('when the Owner leaves a Week where a draft was running', () => {
  beforeEach(() => {
    queryClient.setQueryData(queryKey, rotaWith([first]));
  });

  it('loads the Rota again on return, rather than showing the one from before the save', async () => {
    forgetRota(queryClient, rotaRef);
    const returned = queryClient.query(rotaQuery(rotaRef));
    await settle();
    network.answer(0, rotaWith([first, second]));
    expect((await returned).shifts).toEqual([first, second]);
  });

  describe('and the Owner comes back while the Rota is still being fetched', () => {
    let loaded: Promise<Rota>;
    let outcome: PromiseSettledResult<Rota>;

    beforeEach(async () => {
      queryClient.removeQueries({ queryKey });
      loaded = queryClient.query(rotaQuery(rotaRef));
      await settle();
      forgetRota(queryClient, rotaRef);
      network.answer(0, rotaWith([first]));
      [outcome] = await Promise.allSettled([loaded]);
      await settle();
    });

    it('lets the loader resolve', () => {
      expect(outcome.status).toBe('fulfilled');
    });

    it('asks again once that answer is in', () => {
      expect(network.requests()).toBe(2);
    });
  });
});

describe('when the panel of a running draft unmounts', () => {
  beforeEach(() => {
    queryClient.setQueryData(queryKey, rotaWith([first]));
  });

  describe('and the Rota is still shown', () => {
    let stopShowing: () => void;

    beforeEach(async () => {
      stopShowing = new QueryObserver(queryClient, rotaQuery(rotaRef)).subscribe(() => undefined);
      refetchOrForgetRota(queryClient, rotaRef);
      await settle();
    });

    afterEach(() => {
      stopShowing();
    });

    it('keeps the Rota on screen while it asks again', () => {
      expect([cachedShifts(queryClient), network.requests()]).toEqual([[first], 1]);
    });
  });

  describe('and the Week was left', () => {
    beforeEach(() => {
      refetchOrForgetRota(queryClient, rotaRef);
    });

    it('forgets the Rota, so it loads again on return', () => {
      expect(queryClient.getQueryData(queryKey)).toBeUndefined();
    });
  });
});

const hoursOf = (staffMemberId: string) =>
  queryClient.getQueryData(queryKey)?.hours.find((each) => each.staffMemberId === staffMemberId)?.workedMinutes;

describe('when a Shift is edited, deleted or its row removed on a Rota that shows hours', () => {
  const kimId = '3a7c1e52-8b0d-4f6a-9d2e-5c4b1a9e7f30';

  beforeEach(() => {
    queryClient.setQueryData(queryKey, {
      ...rotaWith([first, second]),
      hours: [
        { staffMemberId: samId, workedMinutes: 120 + 960, targetMinutes: null, maximumMinutes: null },
        { staffMemberId: kimId, workedMinutes: 0, targetMinutes: null, maximumMinutes: null },
      ],
    });
  });

  it('drops the hours of a Shift that is shortened', () => {
    replaceShiftInRota(queryClient, rotaRef, { ...first, endsAt: '2027-01-05T13:00:00.000Z' });
    expect(hoursOf(samId)).toBe(120 + 960 - 240);
  });

  it('moves the hours to the other Staff Member when the Shift is given to them', () => {
    replaceShiftInRota(queryClient, rotaRef, { ...first, staffMemberId: kimId });
    expect([hoursOf(samId), hoursOf(kimId)]).toEqual([120 + 480, 480]);
  });

  it('takes the hours off when the Shift is deleted', () => {
    removeShiftFromRota(queryClient, rotaRef, first.id);
    expect(hoursOf(samId)).toBe(120 + 480);
  });

  it('takes every hour of their Shifts off when their row is removed, keeping other Departments', () => {
    removeRowFromRota(queryClient, rotaRef, samId);
    expect(hoursOf(samId)).toBe(120);
  });
});

describe('when a Shift is added to another Department whose Rota is on screen', () => {
  const otherRef = { ...rotaRef, departmentId: '1a2b3c4d-5e6f-4a1b-8c2d-9e0f1a2b3c4d' };
  const otherKey = rotaQuery(otherRef).queryKey;
  let stopWatching: () => void;

  beforeEach(async () => {
    queryClient.setQueryData(otherKey, rotaWith([second]));
    stopWatching = new QueryObserver(queryClient, rotaQuery(otherRef)).subscribe(() => undefined);
    addShiftToRota(queryClient, rotaRef, { ...first, departmentId: otherRef.departmentId });
    await settle();
  });

  afterEach(() => {
    stopWatching();
  });

  it('keeps showing what it had', () => {
    expect(queryClient.getQueryData(otherKey)?.shifts).toEqual([second]);
  });

  it('asks for it again', () => {
    expect(network.requests()).toBe(1);
  });
});
