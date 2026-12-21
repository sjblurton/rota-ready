import { describe, expect, it } from 'vitest';
import { newErrorEmail, type NewErrorGroup } from './new-error-email.js';

const GROUP: NewErrorGroup = {
  source: 'api',
  message: 'Invalid time zone',
  screen: 'POST /api/venues/:venueId/rota',
  appVersion: 'a1b2c3d',
  occurredAt: new Date('2026-12-01T09:00:00Z'),
};

describe('newErrorEmail', () => {
  describe('when the error came from the API', () => {
    it('says so, with the message, screen, time, version and the Operator page link', () => {
      const { subject, text } = newErrorEmail({
        group: GROUP,
        webUrl: 'https://rotaready.dev',
        isLastOfTheHour: false,
      });
      expect(subject).toBe('Rota Ready: new error in the API');
      expect(text).toBe(
        [
          'A new error appeared in the API.',
          '',
          'Message: Invalid time zone',
          'Screen: POST /api/venues/:venueId/rota',
          'When: 2026-12-01T09:00:00.000Z',
          'App version: a1b2c3d',
          '',
          'Open the Operator page: https://rotaready.dev/operator',
        ].join('\n'),
      );
    });
  });

  describe('when a Staff Link page crashed', () => {
    it('says it came from the browser', () => {
      const { subject } = newErrorEmail({
        group: { ...GROUP, source: 'staff_link' },
        webUrl: 'https://rotaready.dev',
        isLastOfTheHour: false,
      });
      expect(subject).toBe('Rota Ready: new error in the browser');
    });
  });

  describe('when it is the fifth of the hour', () => {
    it('says more new errors may be waiting on the Operator page', () => {
      const { text } = newErrorEmail({ group: GROUP, webUrl: 'https://rotaready.dev', isLastOfTheHour: true });
      expect(text).toContain('More new errors may be waiting on the Operator page.');
    });
  });
});
