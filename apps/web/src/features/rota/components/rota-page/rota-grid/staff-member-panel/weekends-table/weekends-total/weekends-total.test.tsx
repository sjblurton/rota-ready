import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { WeekendsTotal } from './weekends-total';

describe.each([
  { recorded: 0, worked: 0, says: 'No record for the last 8 weekend days.' },
  { recorded: 1, worked: 1, says: 'Worked 1 of the 1 weekend days on record, out of the last 8.' },
  { recorded: 7, worked: 3, says: 'Worked 3 of the 7 weekend days on record, out of the last 8.' },
  { recorded: 8, worked: 5, says: 'Worked 5 of the last 8 weekend days.' },
])('when $recorded of the last 8 weekend days are on record', ({ recorded, worked, says }) => {
  const html = renderToStaticMarkup(<WeekendsTotal worked={worked} recorded={recorded} />);

  it('says it in one line', () => {
    expect(html).toBe(`<p class="text-sm text-muted-foreground">${says}</p>`);
  });
});
