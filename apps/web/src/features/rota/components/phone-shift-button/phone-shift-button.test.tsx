import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { PhoneShiftButton, type PhoneShiftMarks } from './phone-shift-button';

const LABEL = 'Sam Jones';
const OVERNIGHT_LABEL = 'Sam Jones, 20:00–02:00 (+1)';
const SHIFT = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z', untilClose: false };

const PLAIN: PhoneShiftMarks = {
  warning: false,
  note: false,
  response: null,
  closed: false,
  changed: false,
  drafted: false,
  names: [],
  timeZone: 'Europe/London',
};

function classesOf(marks: PhoneShiftMarks) {
  const html = renderToStaticMarkup(<PhoneShiftButton shift={SHIFT} label={LABEL} marks={marks} />);
  return /class="([^"]*)"/.exec(html)?.[1]?.split(' ') ?? [];
}

describe('when a Shift ends after midnight', () => {
  let html = '';

  beforeAll(() => {
    const overnight = { ...SHIFT, startsAt: '2026-11-17T20:00:00.000Z', endsAt: '2026-11-18T02:00:00.000Z' };
    html = renderToStaticMarkup(<PhoneShiftButton shift={overnight} label={OVERNIGHT_LABEL} marks={PLAIN} />);
  });

  it('shows only the start and end in the box', () => {
    expect(html).toContain('<span>20:00</span><span>02:00</span></span></button>');
  });

  it('keeps the next day in the name read out', () => {
    expect(html).toContain(`aria-label="${OVERNIGHT_LABEL}"`);
  });
});

describe('when a Shift on a closed day needs cover', () => {
  let classes: string[] = [];

  beforeAll(() => {
    classes = classesOf({ ...PLAIN, closed: true, response: 'needsCover' });
  });

  it('takes the Needs cover colour over the closed one', () => {
    expect(classes).toContain('bg-needs-cover');
    expect(classes).not.toContain('bg-closed');
  });
});

describe('when a drafted Shift has a warning', () => {
  let classes: string[] = [];

  beforeAll(() => {
    classes = classesOf({ ...PLAIN, drafted: true, warning: true });
  });

  it('keeps the dashed outline in the warning colour', () => {
    expect(classes).toContain('border-dashed');
    expect(classes).toContain('border-warning-border');
    expect(classes).not.toContain('border-primary');
  });
});
