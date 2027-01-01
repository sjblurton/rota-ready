import { rotaSchema, rotaStatus, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countShiftForm } from '@/features/rota/queries/shift-forms-queries/shift-forms-queries';
import { addShiftToRota, refreshingRotaQuery, type RotaRef } from './rota-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};
const refreshing = refreshingRotaQuery(rotaRef, { isPaused: false });
const { queryKey } = refreshing;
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

function shownShifts() {
  return queryClient.getQueryData(queryKey)?.shifts;
}

async function startBackgroundRefresh() {
  void queryClient.query({ ...refreshing, staleTime: 0 });
  await settle();
}

let queryClient: QueryClient;
let network: ReturnType<typeof fakeNetwork>;

beforeEach(() => {
  queryClient = new QueryClient();
  network = fakeNetwork();
  queryClient.setQueryData(queryKey, rotaWith([first]));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('when a Shift is opened while a background refresh is on its way', () => {
  beforeEach(async () => {
    await startBackgroundRefresh();
    countShiftForm(queryClient);
    network.answer(0, rotaWith([second]));
    await settle();
  });

  it('keeps the Rota as it was when the Shift was opened', () => {
    expect(shownShifts()).toEqual([first]);
  });
});

describe('when the Rota is asked for while a Shift is already open', () => {
  beforeEach(async () => {
    countShiftForm(queryClient);
    await startBackgroundRefresh();
    network.answer(0, rotaWith([second]));
    await settle();
  });

  it('takes the answer', () => {
    expect(shownShifts()).toEqual([second]);
  });
});

describe('when a drafted Shift arrives while a background refresh is on its way', () => {
  beforeEach(async () => {
    await startBackgroundRefresh();
    addShiftToRota(queryClient, rotaRef, second);
    network.answer(0, rotaWith([first]));
    await settle();
    network.answer(1, rotaWith([first, second]));
    await settle();
  });

  it('shows the Shift once, after the ones already there', () => {
    expect(shownShifts()).toEqual([first, second]);
  });
});

describe.each([
  { isPaused: false, interval: 30_000, doesRefresh: true },
  { isPaused: true, interval: false, doesRefresh: false },
])('when a Rota refreshes with paused $isPaused', ({ isPaused, interval, doesRefresh }) => {
  it('sets the timer and the return to the tab to match', () => {
    const options = refreshingRotaQuery(rotaRef, { isPaused });

    expect([options.refetchInterval, options.refetchOnWindowFocus]).toEqual([interval, doesRefresh]);
  });
});
