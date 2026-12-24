import { beforeEach, describe, expect, it } from 'vitest';
import { shiftBoxIcons } from './shift-box-icons';

describe('shiftBoxIcons', () => {
  let shown: ReturnType<typeof shiftBoxIcons>;

  describe('when a Draft Shift has nothing to mark', () => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response: null, changed: false, note: false });
    });

    it('draws no icon', () => {
      expect(shown).toEqual({ icons: [], more: 0 });
    });
  });

  describe.each(['pending', 'noReply'] as const)('when the answer is %s', (response) => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response, changed: false, note: false });
    });

    it('draws Not seen', () => {
      expect(shown).toEqual({ icons: ['notSeen'], more: 0 });
    });
  });

  describe('when the Shift is Not seen, changed and has a note', () => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response: 'pending', changed: true, note: true });
    });

    it('draws Not seen then changed, and counts the note as one more', () => {
      expect(shown).toEqual({ icons: ['notSeen', 'changed'], more: 1 });
    });
  });

  describe('when a Seen Shift has a note', () => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response: 'confirmed', changed: false, note: true });
    });

    it('draws the note before Seen', () => {
      expect(shown).toEqual({ icons: ['note', 'seen'], more: 0 });
    });
  });

  describe('when a Seen Shift was changed and has a note', () => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response: 'confirmed', changed: true, note: true });
    });

    it('leaves Seen as the one over the cap', () => {
      expect(shown).toEqual({ icons: ['changed', 'note'], more: 1 });
    });
  });

  describe('when a Shift needing cover was changed and has a note', () => {
    beforeEach(() => {
      shown = shiftBoxIcons({ response: 'needsCover', changed: true, note: true });
    });

    it('draws Needs cover first and keeps to two icons', () => {
      expect(shown).toEqual({ icons: ['needsCover', 'changed'], more: 1 });
    });
  });
});
