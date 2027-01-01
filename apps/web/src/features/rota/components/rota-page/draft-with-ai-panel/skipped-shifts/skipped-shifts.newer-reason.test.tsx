import { draftEventName, shiftSkipCode } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { draftEventsFrom } from '@/features/rota/components/rota-page/draft-events-from/draft-events-from';
import { SkippedShifts } from './skipped-shifts';

describe.each([
  { code: 'a_reason_added_later', words: 'a rule stops it' },
  { code: shiftSkipCode.sixth_day, words: 'would work six days or more two Weeks in a row' },
])('when the API skips a Shift with the code $code', ({ code, words }) => {
  let html: string;

  beforeEach(() => {
    const events = draftEventsFrom([
      {
        event: draftEventName.skipped,
        data: JSON.stringify({
          staffMember: 'Sam Jones',
          date: '2027-03-13',
          start: '12:00',
          end: '18:00',
          role: 'Chef',
          reasons: [{ code }],
        }),
      },
    ]);
    const skipped = events.flatMap((each) => (each.event === draftEventName.skipped ? [each.data] : []));
    html = renderToStaticMarkup(<SkippedShifts skipped={skipped} />);
  });

  it('lists the Shift with the words for it', () => {
    expect(html).toContain(`Sam Jones, Sat 13 Mar, 12:00–18:00: ${words}`);
  });
});
