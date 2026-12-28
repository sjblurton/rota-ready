import type { WeekendDayState } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { WeekendsTotal } from './weekends-total';

type Weekend = [saturday: WeekendDayState, sunday: WeekendDayState, isDraft: boolean];

describe.each<{ name: string; weekends: Weekend[]; says: string }>([
  {
    name: 'nobody had them on a Rota',
    weekends: [['not_on_rota', 'not_on_rota', false]],
    says: 'Not on a Rota for any of these weekends.',
  },
  {
    name: 'every day has passed',
    weekends: [
      ['worked', 'off', false],
      ['unavailable', 'worked', false],
      ['not_on_rota', 'not_on_rota', false],
    ],
    says: 'Worked 2 of 4 weekend days on record.',
  },
  {
    name: 'a Draft Week has passed',
    weekends: [['worked', 'off', true]],
    says: 'Worked 1 of 2 weekend days on record, the Draft included.',
  },
  {
    name: 'they are not on the Draft Week',
    weekends: [
      ['not_on_rota', 'not_on_rota', true],
      ['worked', 'off', false],
    ],
    says: 'Worked 1 of 2 weekend days on record.',
  },
  {
    name: 'a day is still to come',
    weekends: [['planned', 'off', false]],
    says: 'Worked or planned 1 of 2 weekend days on record.',
  },
  {
    name: 'a day of a Draft is still to come',
    weekends: [
      ['planned', 'planned', true],
      ['worked', 'off', false],
    ],
    says: 'Worked or planned 3 of 4 weekend days on record, the Draft included.',
  },
])('when $name', ({ weekends, says }) => {
  const html = renderToStaticMarkup(
    <WeekendsTotal
      weekends={weekends.map(([saturday, sunday, isDraft], index) => ({
        weekStart: `2027-01-0${index + 1}`,
        saturday,
        sunday,
        isDraft,
      }))}
    />,
  );

  it('says it in one line', () => {
    expect(html).toBe(`<p class="text-sm text-muted-foreground">${says}</p>`);
  });
});
