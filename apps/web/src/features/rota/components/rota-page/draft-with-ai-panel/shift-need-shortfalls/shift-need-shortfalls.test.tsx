import { QueryClient } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draftShortfallsQuery } from '@/features/rota/queries/rota-queries/rota-queries';
import '@/i18n/i18n';
import { ShiftNeedShortfalls } from './shift-need-shortfalls';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

describe('when a newer API gives somebody a reason this web app has no words for', () => {
  let html: string;

  beforeEach(async () => {
    const body = [
      {
        shiftNeedId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        date: '2027-03-13',
        role: 'Chef',
        startTime: '12:00',
        endTime: '18:00',
        short: 1,
        people: [
          {
            staffMemberId: '3a2c7d10-1b4e-4f5a-9c6d-2e8f0a1b3c4d',
            name: 'Sam Jones',
            reasons: [{ code: 'a_reason_added_later' }],
          },
        ],
      },
    ];
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json(body)));
    const rotaRef = { venueId: 'venue', departmentId: 'kitchen', weekStart: '2027-03-08' };
    const shortfalls = await new QueryClient().query(draftShortfallsQuery(rotaRef));
    html = renderToStaticMarkup(<ShiftNeedShortfalls shortfalls={shortfalls} />);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists them with a general reason', () => {
    expect(html).toContain('Sam Jones: a rule stops it');
  });
});
