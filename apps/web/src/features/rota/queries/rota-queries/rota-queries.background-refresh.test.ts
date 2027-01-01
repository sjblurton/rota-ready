import { rotaSchema, rotaStatus, shiftResponse, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addShiftToRota, pollingRotaQuery, type RotaRef } from './rota-queries';

const accessToken = vi.fn<() => Promise<string>>();

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => accessToken() }));

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};
const polling = pollingRotaQuery(rotaRef);
const { queryKey } = polling;
const samId = '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10';

function rotaWith(shifts: Shift[]) {
  return rotaSchema.parse({
    weekStart: rotaRef.weekStart,
    status: rotaStatus.published,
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
    response: shiftResponse.pending,
    started: false,
    changed: false,
    noCloseTime: false,
  };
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
    answer: (index: number, rota: Rota) => waiting[index]?.respond(Response.json(rota)),
  };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

function shownShifts() {
  return queryClient.getQueryData(queryKey)?.shifts;
}

async function startBackgroundRefresh() {
  void queryClient.query({ ...polling, staleTime: 0 });
  await settle();
}

let queryClient: QueryClient;
let network: ReturnType<typeof fakeNetwork>;

beforeEach(() => {
  accessToken.mockResolvedValue('token');
  queryClient = new QueryClient();
  network = fakeNetwork();
  queryClient.setQueryData(queryKey, rotaWith([first]));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('when a drafted Shift arrives while a background refresh is on its way', () => {
  beforeEach(async () => {
    await startBackgroundRefresh();
    addShiftToRota(queryClient, rotaRef, second);
    network.answer(0, rotaWith([first]));
    await settle();
  });

  it('shows the Shift once the older answer has arrived', () => {
    expect(shownShifts()?.filter(({ id }) => id === second.id)).toHaveLength(1);
  });

  it('shows the Shift after the ones already there', () => {
    expect(shownShifts()).toEqual([first, second]);
  });
});
