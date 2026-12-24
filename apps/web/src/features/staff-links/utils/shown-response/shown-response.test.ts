import { staffLinkShiftSchema, type ShiftResponse } from '@rota-ready/shared';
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

  describe.each<ShiftResponse>(['pending', 'confirmed'])('when cover is asked for on a %s Shift', (response) => {
    beforeEach(() => {
      shown = shownResponse({ response, started: false, coverRequest: { reason: null } });
    });

    it('shows Needs cover', () => {
      expect(shown).toBe('needsCover');
    });
  });

  describe('when an API rolled back to the previous version sends a Shift that needs cover', () => {
    beforeEach(() => {
      const shift = staffLinkShiftSchema.parse({
        id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        startsAt: '2026-11-19T09:00:00.000Z',
        endsAt: '2026-11-19T17:00:00.000Z',
        untilClose: false,
        role: 'Kitchen',
        departmentId: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
        department: 'Main',
        notes: null,
        response: 'declined',
        declineReason: 'Dentist',
        coverRequest: { reason: 'Dentist' },
        started: false,
        previous: null,
      });
      shown = shownResponse(shift);
    });

    it('reads the reply, and shows Needs cover', () => {
      expect(shown).toBe('needsCover');
    });
  });
});
