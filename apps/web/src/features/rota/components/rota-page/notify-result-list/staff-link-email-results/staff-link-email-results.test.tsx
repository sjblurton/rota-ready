import { emailStatus, shiftUpdateKind, type StaffLinkEmailWithUpdates } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { StaffLinkEmailResults } from './staff-link-email-results';

const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z', untilClose: false };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z', untilClose: false };

const emails: StaffLinkEmailWithUpdates[] = [
  {
    staffMemberId: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Sam Jones',
    status: emailStatus.sent,
    staffLinkToken: null,
    updates: [],
  },
  {
    staffMemberId: '4f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Kit Quiet',
    status: emailStatus.no_email,
    staffLinkToken: 'kit-token',
    updates: [{ kind: shiftUpdateKind.changed, ...MONDAY_10_TO_5, previous: MONDAY_9_TO_5 }],
  },
  {
    staffMemberId: '5f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Jo Bloggs',
    status: emailStatus.failed,
    staffLinkToken: 'jo-token',
    updates: [],
  },
];

describe('when the Pro result list has one Staff Member emailed, one with no email and one failed', () => {
  const html = renderToStaticMarkup(<StaffLinkEmailResults timeZone="Europe/London" emails={emails} />);

  it('offers Copy link for the one with no email', () => {
    expect(html).toContain('Copy Kit Quiet&#x27;s Staff Link');
  });

  it('offers Copy link for the failed one', () => {
    expect(html).toContain('Copy Jo Bloggs&#x27;s Staff Link');
  });

  it('offers no Copy link for the one who was emailed', () => {
    expect(html).not.toContain('Copy Sam Jones');
  });

  it("shows what changed for the one with no email, in the Venue's time zone", () => {
    expect(html).toContain('Mon 16 Nov, 10:00–17:00: was 09:00–17:00');
  });

  it('tells the Owner to use Copy link for No email and Failed', () => {
    expect(html).toContain('Anyone marked No email or Failed wasn&#x27;t emailed. Use Copy link');
  });
});
