import { shiftResponse, type RotaView } from '@rota-ready/shared';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { ViewerDaySheet } from '@/features/rota/components/rota-for-member/manager-rota-page/viewer-rota-page/viewer-day-sheet/viewer-day-sheet';
import { SideSheetsContext } from '@/lib/side-sheets/side-sheets';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import { ViewerPhoneGrid } from './viewer-phone-grid';

const SAM = { id: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', name: 'Sam Jones' };
const PAT = { id: '4f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', name: 'Pat Lee' };
const WEEK_START = '2026-11-16';
const NO_SIDE_SHEET_OPEN = {
  openId: undefined,
  open: () => undefined,
  close: () => undefined,
  wasReplaced: () => false,
};

function shift(overrides: Partial<RotaView['shifts'][number]> & Pick<RotaView['shifts'][number], 'id'>) {
  return {
    staffMemberId: SAM.id,
    startsAt: '2026-11-17T09:00:00.000Z',
    endsAt: '2026-11-17T13:00:00.000Z',
    untilClose: false,
    started: false,
    role: 'Cook',
    response: shiftResponse.pending,
    ...overrides,
  };
}

async function render({ shifts, staff }: Pick<RotaView, 'shifts' | 'staff'>) {
  const rota: RotaView = {
    weekStart: WEEK_START,
    status: 'published',
    staff,
    shifts,
    closedDates: [],
    bankHolidays: [],
  };
  const days = rotaDaysOf({ weekStart: WEEK_START, today: '2026-11-18', closedDates: [], bankHolidays: [] });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <SideSheetsContext value={NO_SIDE_SHEET_OPEN}>
          <ViewerDaySheet rota={rota} days={days} timeZone="Europe/London">
            <ViewerPhoneGrid rota={rota} days={days} timeZone="Europe/London" />
          </ViewerDaySheet>
        </SideSheetsContext>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

describe('when a Manager with Can view reads a Week with a split shift, a confirmed Shift and a started Shift', () => {
  let html = '';

  beforeAll(async () => {
    const shifts = [
      shift({ id: 'a1a1a1a1-6a3c-4d39-9a4e-0c8f3b1d2e5a', response: shiftResponse.confirmed }),
      shift({
        id: 'b1b1b1b1-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        startsAt: '2026-11-17T17:00:00.000Z',
        endsAt: '2026-11-17T21:00:00.000Z',
      }),
      shift({
        id: 'c1c1c1c1-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        staffMemberId: PAT.id,
        started: true,
        response: shiftResponse.pending,
      }),
    ];
    html = await render({ shifts, staff: [SAM, PAT] });
  });

  it('shows each name once above its row', () => {
    expect([html.split('Sam Jones</span>').length - 1, html.split('Pat Lee</span>').length - 1]).toEqual([1, 1]);
  });

  it('shows the split shift as two buttons', () => {
    expect(html.match(/aria-label="View Sam Jones/g)).toHaveLength(2);
  });

  it('puts Seen, Not seen and No reply in the Shifts accessible names', () => {
    expect(html).toMatch(/View Sam Jones&#x27;s Shift on [^"]*\. Seen"/);
    expect(html).toMatch(/View Sam Jones&#x27;s Shift on [^"]*\. Not seen"/);
    expect(html).toMatch(/View Pat Lee&#x27;s Shift on [^"]*\. No reply"/);
  });

  it('has no way to add or edit a Shift', () => {
    expect(html).not.toMatch(/Add a Shift|Edit |Add Shift|Remove|Save changes|Delete/i);
  });

  it('shows no hours or warnings', () => {
    const announcedValues = [...html.matchAll(/\s(?:aria-label|aria-description|title)="([^"]*)"/g)].map(
      ([, value]) => value,
    );
    const visibleText = [html.replaceAll(/<[^>]*>/g, ' '), ...announcedValues].join(' ');
    expect(visibleText).not.toMatch(/warning|hours|\bmax\b|Unavailable|rest/i);
  });
});

describe('when a Manager with Can view reads a Published Week with no Shifts', () => {
  let html = '';

  beforeAll(async () => {
    html = await render({ shifts: [], staff: [] });
  });

  it('says nobody is working', () => {
    expect(html).toContain('Nobody is working this Week');
  });

  it('shows no empty table', () => {
    expect(html).not.toContain('<table');
  });
});
