import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { PhoneHours } from './phone-hours';

const SAM = '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

type Limits = { targetMinutes: number | null; maximumMinutes: number | null };

function textOf(limits: Limits) {
  const html = renderToStaticMarkup(<PhoneHours hours={{ staffMemberId: SAM, workedMinutes: 600, ...limits }} />);
  return html.replaceAll(/<[^>]+>/g, '');
}

describe('when a Staff Member has a Maximum and no Target', () => {
  let text = '';

  beforeEach(() => {
    text = textOf({ targetMinutes: null, maximumMinutes: 1200 });
  });

  it('calls the number a maximum', () => {
    expect(text).toBe('10h, max 20h');
  });
});

describe('when a Staff Member has a Target and a Maximum', () => {
  let text = '';

  beforeEach(() => {
    text = textOf({ targetMinutes: 900, maximumMinutes: 1200 });
  });

  it('shows the hours of the Target', () => {
    expect(text).toBe('10h of 15h');
  });
});
