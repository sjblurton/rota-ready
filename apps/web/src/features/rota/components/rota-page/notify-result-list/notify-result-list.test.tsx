import {
  emailStatus,
  notifiedBy,
  publishResultSchema,
  shiftUpdateKind,
  type StaffLinkEmailWithUpdates,
} from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { rotaNews } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { NotifyResultList } from './notify-result-list';

vi.stubGlobal('location', new URL('http://localhost:3000'));

const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z', untilClose: false };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z', untilClose: false };

const emails: StaffLinkEmailWithUpdates[] = [
  {
    staffMemberId: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Sam Jones',
    status: emailStatus.sent,
    phone: '07700 900101',
    staffLinkToken: 'sam-token',
    updates: [],
  },
  {
    staffMemberId: '4f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Kit Quiet',
    status: emailStatus.no_email,
    phone: null,
    staffLinkToken: 'kit-token',
    updates: [{ kind: shiftUpdateKind.changed, ...MONDAY_10_TO_5, previous: MONDAY_9_TO_5 }],
  },
  {
    staffMemberId: '5f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Jo Bloggs',
    status: emailStatus.failed,
    phone: '020 7946 0958',
    staffLinkToken: 'jo-token',
    updates: [],
  },
];

const week = { news: rotaNews.published, venueName: 'The Crown', weekStart: '2026-11-16' };

function messagesOf(html: string) {
  return [...html.matchAll(/href="(https:\/\/wa\.me\/[^"]*)"/g)].map(([, href = '']) => decodeURIComponent(href));
}

describe('when the Pro result list has one Staff Member emailed, one with no email and one failed', () => {
  const html = renderToStaticMarkup(
    <NotifyResultList timeZone="Europe/London" week={week} result={{ notifiedBy: notifiedBy.rota_ready, emails }} />,
  );

  it('offers Copy link for the one with no email', () => {
    expect(html).toContain('Copy Kit Quiet&#x27;s Staff Link');
  });

  it('offers Copy link for the failed one', () => {
    expect(html).toContain('Copy Jo Bloggs&#x27;s Staff Link');
  });

  it('offers Copy link for the one who was emailed', () => {
    expect(html).toContain('Copy Sam Jones&#x27;s Staff Link');
  });

  it('offers Open for the one who was emailed', () => {
    expect(html).toContain('Open Sam Jones&#x27;s Staff Link');
  });

  it('offers WhatsApp to their chat only for the one with a mobile number', () => {
    expect([...html.matchAll(/aria-label="WhatsApp ([^"]+) their Staff Link"/g)].map(([, name]) => name)).toEqual([
      'Sam Jones',
    ]);
  });

  it('offers to choose the chat for the one with a landline and the one with no number', () => {
    expect(
      [...html.matchAll(/aria-label="Choose in WhatsApp who gets ([^"]+?)&#x27;s Staff Link"/g)].map(
        ([, name]) => name,
      ),
    ).toEqual(['Kit Quiet', 'Jo Bloggs']);
  });

  it('writes their own message, with their first name and Staff Link, when the chat is to be chosen', () => {
    expect(messagesOf(html)[1]).toBe(
      'https://wa.me/?text=Hi Kit, the Rota at The Crown for the week of Mon 16 Nov is out. See your Shifts here: http://localhost:3000/s/kit-token',
    );
  });

  it('writes a group message with no Staff Link in it', () => {
    expect(messagesOf(html)[0]).toBe(
      'https://wa.me/?text=The Rota at The Crown for the week of Mon 16 Nov is out. Check your link to see your Shifts. Reply if you need your link.',
    );
  });

  it('writes to the chat of the one with a mobile number', () => {
    expect(messagesOf(html)[3]).toBe(
      'https://wa.me/447700900101?text=Hi Sam, the Rota at The Crown for the week of Mon 16 Nov is out. See your Shifts here: http://localhost:3000/s/sam-token',
    );
  });

  it("shows what changed for the one with no email, in the Venue's time zone", () => {
    expect(html).toContain('Mon 16 Nov, 10:00–17:00: was 09:00–17:00');
  });

  it('lists the ones to send yourself before the ones emailed', () => {
    expect(html.indexOf('Send these yourself')).toBeLessThan(html.indexOf('Emailed'));
  });

  it('lists the failed one among those to send yourself', () => {
    expect(html.indexOf('Jo Bloggs')).toBeLessThan(html.indexOf('Emailed'));
  });

  it('lists the one who was emailed under Emailed', () => {
    expect(html.indexOf('Sam Jones')).toBeGreaterThan(html.indexOf('Emailed'));
  });
});

describe('when the Free result list has one Staff Member to send their link', () => {
  const html = renderToStaticMarkup(
    <NotifyResultList
      timeZone="Europe/London"
      week={{ ...week, news: rotaNews.updated }}
      result={{
        notifiedBy: notifiedBy.owner,
        staffMembers: [
          {
            staffMemberId: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
            name: 'Sam Jones',
            phone: '07700 900101',
            staffLinkToken: 'sam-token',
            updates: [{ kind: shiftUpdateKind.added, ...MONDAY_10_TO_5 }],
          },
        ],
      }}
    />,
  );

  it('lists them to send yourself', () => {
    expect(html).toContain('Send these yourself');
  });

  it('has no Emailed list', () => {
    expect(html).not.toContain('Emailed');
  });

  it('writes a group message that says the Rota has changed', () => {
    expect(messagesOf(html)[0]).toContain('for the week of Mon 16 Nov has changed.');
  });

  it('writes them a message that says their Shifts have changed', () => {
    expect(messagesOf(html)[1]).toContain('your Shifts at The Crown for the week of Mon 16 Nov have changed.');
  });

  it('shows what changed for them', () => {
    expect(html).toContain('Mon 16 Nov, 10:00–17:00: new');
  });
});

describe('when the Venue has more than one Department', () => {
  const html = renderToStaticMarkup(
    <NotifyResultList
      timeZone="Europe/London"
      week={{ ...week, departmentName: 'Kitchen' }}
      result={{ notifiedBy: notifiedBy.rota_ready, emails }}
    />,
  );

  it('names the Department in the group message', () => {
    expect(messagesOf(html)[0]).toContain('The Kitchen Rota at The Crown for the week of Mon 16 Nov is out.');
  });

  it('names the Department in the message to one person', () => {
    expect(messagesOf(html)[3]).toContain('Hi Sam, the Kitchen Rota at The Crown for the week of Mon 16 Nov is out.');
  });
});

describe('when the API still running has not sent phone numbers, or a Staff Link token for someone emailed', () => {
  const result = publishResultSchema.parse({
    notifiedBy: notifiedBy.rota_ready,
    emails: [
      {
        staffMemberId: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        name: 'Sam Jones',
        status: emailStatus.sent,
        staffLinkToken: null,
      },
      {
        staffMemberId: '4f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        name: 'Kit Quiet',
        status: emailStatus.no_email,
        staffLinkToken: 'kit-token',
      },
    ],
  });
  const html = renderToStaticMarkup(<NotifyResultList timeZone="Europe/London" week={week} result={result} />);

  it('lists the one who was emailed', () => {
    expect(html).toContain('Sam Jones');
  });

  it('offers no link for the one with no token', () => {
    expect(html).not.toContain('Copy Sam Jones');
  });

  it('offers Copy link for the one with a token', () => {
    expect(html).toContain('Copy Kit Quiet&#x27;s Staff Link');
  });

  it('offers to choose the chat without a phone number', () => {
    expect(html).toContain('Choose in WhatsApp who gets Kit Quiet&#x27;s Staff Link');
  });
});
