import { shiftSkipCode } from '@rota-ready/shared';
import { describe, expect, it } from 'vitest';
import en from '@/i18n/locales/en.json';

describe('the skip codes', () => {
  it('each have a message in the web app', () => {
    const messages = Object.keys(en.rota.draft.skip);
    expect(Object.values(shiftSkipCode).filter((code) => !messages.includes(code))).toEqual([]);
  });
});
