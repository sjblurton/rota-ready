import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { DayKeyList } from './day-key-list';

describe('when the day key is shown to a Manager', () => {
  const html = renderToStaticMarkup(<DayKeyList isForManager />);

  it('does not tell them to add a Special Day, which only the Owner can', () => {
    expect([html.includes('Bank Holiday'), html.includes('you add a Special Day')]).toEqual([true, false]);
  });
});
