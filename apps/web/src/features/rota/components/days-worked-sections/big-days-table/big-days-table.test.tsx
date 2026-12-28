import type { BigDayWorked } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { BigDaysTable } from './big-days-table';

function textOf(bigDays: BigDayWorked[]) {
  return renderToStaticMarkup(<BigDaysTable bigDays={bigDays} />).replaceAll(/<[^>]+>/g, ' ');
}

describe('when some big days are on record and some are not', () => {
  let text = '';

  beforeEach(() => {
    text = textOf([
      {
        kind: 'christmas_eve',
        title: null,
        date: '2026-12-24',
        inThisWeek: true,
        lastTime: { date: '2025-12-24', state: 'worked' },
      },
      {
        kind: 'bank_holiday',
        title: 'Spring bank holiday',
        date: '2026-05-25',
        inThisWeek: false,
        lastTime: { date: '2026-05-25', state: 'no_record' },
      },
    ]);
  });

  it('gives a day in this Week the date it was last worked, and no other', () => {
    expect(text.match(/\d{4}/g)).toEqual(['2025']);
  });

  it('keeps “(this Week)” on it', () => {
    expect(text).toContain('(this Week)');
  });

  it('leaves out the day with no record', () => {
    expect(text).not.toContain('Spring bank holiday');
  });
});

describe('when no big day is on record', () => {
  let text = '';

  beforeEach(() => {
    text = textOf([
      {
        kind: 'new_years_eve',
        title: null,
        date: '2025-12-31',
        inThisWeek: false,
        lastTime: { date: '2025-12-31', state: 'no_record' },
      },
    ]);
  });

  it('says so under the heading', () => {
    expect(text).toContain('No record of any of these days yet.');
  });
});
