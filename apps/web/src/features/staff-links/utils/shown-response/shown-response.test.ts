import type { ShiftResponse } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { shownResponse, type ShownResponse } from './shown-response';

describe('shownResponse', () => {
  let shown: ShownResponse;

  describe('when a Not seen Shift has started', () => {
    beforeEach(() => {
      shown = shownResponse({ response: 'pending', started: true });
    });

    it('shows No reply', () => {
      expect(shown).toBe('noReply');
    });
  });

  describe('when a Not seen Shift has not started', () => {
    beforeEach(() => {
      shown = shownResponse({ response: 'pending', started: false });
    });

    it('shows Pending', () => {
      expect(shown).toBe('pending');
    });
  });

  describe('when a Seen Shift has started', () => {
    beforeEach(() => {
      shown = shownResponse({ response: 'confirmed', started: true });
    });

    it('keeps showing Seen', () => {
      expect(shown).toBe('confirmed');
    });
  });

  describe.each<ShiftResponse>(['pending', 'confirmed', 'declined'])(
    'when cover is asked for on a %s Shift',
    (response) => {
      beforeEach(() => {
        shown = shownResponse({ response, started: false, coverRequest: { reason: null } });
      });

      it('shows Needs cover', () => {
        expect(shown).toBe('needsCover');
      });
    },
  );

  describe('when the API sends a declined Shift with no Cover Request', () => {
    beforeEach(() => {
      shown = shownResponse({ response: 'declined', started: false });
    });

    it('shows Needs cover', () => {
      expect(shown).toBe('needsCover');
    });
  });
});
