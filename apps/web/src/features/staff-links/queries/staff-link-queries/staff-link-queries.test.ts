import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  markStaffLinkShiftsSeen,
  markStaffLinkShiftStarted,
  replaceStaffLinkShift,
  staffLinkPageQuery,
} from './staff-link-queries';

const TOKEN = 'token';
const { queryKey } = staffLinkPageQuery(TOKEN);

const opened: StaffLinkShift = {
  id: 'shift',
  startsAt: '2030-06-03T17:00:00.000Z',
  endsAt: '2030-06-03T22:00:00.000Z',
  untilClose: false,
  role: 'Floor',
  department: 'Floor',
  departmentId: 'floor',
  notes: null,
  response: shiftResponse.pending,
  previous: null,
  started: false,
};

const moved = { ...opened, startsAt: '2030-06-03T09:00:00.000Z', endsAt: '2030-06-03T14:00:00.000Z' };

function pageWith(shift: StaffLinkShift) {
  return {
    app: { id: 'sam', name: 'Red Lion', letters: 'RL' },
    firstName: 'Sam',
    venueName: 'The Red Lion',
    timeZone: 'Europe/London',
    showsDepartments: false,
    shifts: [shift],
    removedShifts: [],
  };
}

describe('when an older fetch of the Staff Link is still on its way', () => {
  let queryClient: QueryClient;
  let deliver: () => void;
  let arrived: Promise<unknown>;

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, pageWith(opened));
    arrived = queryClient
      .query({
        queryKey,
        queryFn: () =>
          new Promise<ReturnType<typeof pageWith>>((resolve) => (deliver = () => resolve(pageWith(opened)))),
        staleTime: 0,
      })
      .catch(() => undefined);
  });

  async function deliverTheOlderAnswer() {
    deliver();
    await arrived;
  }

  function cachedShift() {
    return queryClient.getQueryData(queryKey)?.shifts[0];
  }

  it('keeps an answer saved meanwhile', async () => {
    await replaceStaffLinkShift(queryClient, TOKEN, { ...opened, response: shiftResponse.confirmed });
    await deliverTheOlderAnswer();
    expect(cachedShift()?.response).toBe(shiftResponse.confirmed);
  });

  it('keeps a Shift marked started', async () => {
    await markStaffLinkShiftStarted(queryClient, TOKEN, opened.id);
    await deliverTheOlderAnswer();
    expect(cachedShift()?.started).toBe(true);
  });

  it('keeps the Shifts marked seen', async () => {
    await markStaffLinkShiftsSeen(queryClient, TOKEN, [opened.id]);
    await deliverTheOlderAnswer();
    expect(cachedShift()?.response).toBe(shiftResponse.confirmed);
  });
});

describe('when a Shift that moved since it was opened has started', () => {
  it('marks the Shift as it is now, with its new times', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, pageWith(moved));
    await markStaffLinkShiftStarted(queryClient, TOKEN, opened.id);
    expect(queryClient.getQueryData(queryKey)?.shifts[0]).toEqual({ ...moved, started: true });
  });
});
