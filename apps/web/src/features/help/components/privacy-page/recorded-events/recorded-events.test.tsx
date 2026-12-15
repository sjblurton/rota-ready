import { usageEventNames } from '@rota-ready/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { RecordedEvents } from './recorded-events';

vi.mock('@rota-ready/shared', async (importOriginal) => {
  const shared = await importOriginal<typeof import('@rota-ready/shared')>();
  return { ...shared, usageEventNames: [...shared.usageEventNames, 'fake_event_added_later'] };
});

describe('when the shared list of named events has a new event', () => {
  const html = renderToStaticMarkup(<RecordedEvents />);

  it('lists the new event', () => {
    expect(html).toContain('fake_event_added_later');
  });

  describe.each(usageEventNames.filter((name: string) => name !== 'fake_event_added_later'))(
    'and the event is %s',
    (name) => {
      it('still lists it', () => {
        expect(html).toContain(`>${name}</code>`);
      });
    },
  );
});
