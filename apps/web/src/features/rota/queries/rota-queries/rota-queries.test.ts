import { rotaStatus, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { addRowToRota, addShiftToRota, rotaQuery, type RotaRef } from './rota-queries';

const rotaRef: RotaRef = { venueId: 'venue-1', departmentId: 'department-1', weekStart: '2027-01-04' };
const queryKey = rotaQuery(rotaRef).queryKey;

function rotaWith(shifts: Shift[], status: Rota['status'] = rotaStatus.published): Rota {
  return {
    status,
    rows: [{ staffMemberId: 'staff-1' }],
    shifts,
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: [],
    closes: [],
  } as unknown as Rota;
}

function shiftNamed(id: string) {
  return { id, staffMemberId: 'staff-1', departmentId: rotaRef.departmentId } as unknown as Shift;
}

function answersInOrder() {
  const resolvers: ((rota: Rota) => void)[] = [];
  const queryFn = () =>
    new Promise<Rota>((resolve) => {
      resolvers.push(resolve);
    });
  return {
    queryFn,
    requests: () => resolvers.length,
    answer: (index: number, rota: Rota) => resolvers[index]?.(rota),
  };
}

function startRefetch(queryClient: QueryClient, queryFn: () => Promise<Rota>) {
  return queryClient.query({ queryKey, queryFn, staleTime: 0 }).catch(() => undefined);
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

const first = shiftNamed('first');
const second = shiftNamed('second');

describe('when a refetch of a saved Rota is in flight as the Owner adds a Shift', () => {
  let queryClient: QueryClient;
  let server: ReturnType<typeof answersInOrder>;

  beforeEach(async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, rotaWith([]));
    server = answersInOrder();
    const refetch = startRefetch(queryClient, server.queryFn);
    addShiftToRota(queryClient, rotaRef, first);
    server.answer(0, rotaWith([]));
    await refetch;
    await settle();
    server.answer(1, rotaWith([first]));
    await settle();
  });

  it('asks the server again after the write', () => {
    expect(server.requests()).toBe(2);
  });

  it('shows the Shift once the newer answer arrives', () => {
    expect(queryClient.getQueryData(queryKey)?.shifts).toEqual([first]);
  });

  it('leaves no fetch running', () => {
    expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle');
  });
});

describe('when a refetch is in flight as the Owner makes two quick edits', () => {
  let queryClient: QueryClient;
  let server: ReturnType<typeof answersInOrder>;

  beforeEach(async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, rotaWith([]));
    server = answersInOrder();
    const refetch = startRefetch(queryClient, server.queryFn);
    addShiftToRota(queryClient, rotaRef, first);
    addShiftToRota(queryClient, rotaRef, second);
    server.answer(0, rotaWith([]));
    await refetch;
    await settle();
    server.answer(1, rotaWith([first, second]));
    await settle();
  });

  it('keeps both Shifts', () => {
    expect(queryClient.getQueryData(queryKey)?.shifts).toEqual([first, second]);
  });

  it('asks the server once more, not once per edit', () => {
    expect(server.requests()).toBe(2);
  });
});

describe('when the Rota has not loaded yet as a row is added', () => {
  let outcome: { rota?: Rota; error?: unknown };

  beforeEach(async () => {
    const queryClient = new QueryClient();
    const server = answersInOrder();
    outcome = {};
    const loading = queryClient
      .query({ queryKey, queryFn: server.queryFn, staleTime: 'static' })
      .then((rota) => (outcome.rota = rota))
      .catch((error: unknown) => (outcome.error = error));
    addRowToRota(queryClient, rotaRef, 'staff-2');
    server.answer(0, rotaWith([]));
    await loading;
  });

  it('still loads the Rota', () => {
    expect(outcome.error).toBeUndefined();
    expect(outcome.rota?.shifts).toEqual([]);
  });
});
