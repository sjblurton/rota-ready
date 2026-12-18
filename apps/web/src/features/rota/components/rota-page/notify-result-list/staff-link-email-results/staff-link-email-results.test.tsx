import { emailStatus, type StaffLinkEmail } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { StaffLinkEmailResults } from './staff-link-email-results';

const emails: StaffLinkEmail[] = [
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
  {
    staffMemberId: '5f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
    name: 'Jo Bloggs',
    status: emailStatus.failed,
    staffLinkToken: 'jo-token',
  },
];

describe('when the Pro result list has one Staff Member emailed, one with no email and one failed', () => {
  const html = renderToStaticMarkup(<StaffLinkEmailResults emails={emails} />);

  it('offers Copy link for the one with no email', () => {
    expect(html).toContain('Copy Kit Quiet&#x27;s Staff Link');
  });

  it('offers Copy link for the failed one', () => {
    expect(html).toContain('Copy Jo Bloggs&#x27;s Staff Link');
  });

  it('offers no Copy link for the one who was emailed', () => {
    expect(html).not.toContain('Copy Sam Jones');
  });
});
