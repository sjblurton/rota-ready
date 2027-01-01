import { receivedDraftEventSchema } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { SkippedShifts } from './skipped-shifts';

describe('when a newer API skips a Shift for a reason this web app has no words for', () => {
  let html: string;

  beforeEach(() => {
    const { event, data } = receivedDraftEventSchema.parse({
      event: 'skipped',
      data: {
        staffMember: 'Sam Jones',
        date: '2027-03-13',
        start: '12:00',
        end: '18:00',
        role: 'Chef',
        reasons: [{ code: 'a_reason_added_later' }],
      },
    });
    html = renderToStaticMarkup(<SkippedShifts skipped={event === 'skipped' ? [data] : []} />);
  });

  it('still lists the Shift, with a general reason', () => {
    expect(html).toContain('Sam Jones, Sat 13 Mar, 12:00–18:00: a rule stops it');
  });
});
