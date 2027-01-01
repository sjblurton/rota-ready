import { apiErrorCode } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/api';
import { apiErrorMessage } from './api-error-message';
import { i18n } from './i18n';

describe('apiErrorMessage', () => {
  let message: string;

  describe('when the API responded with a known error code', () => {
    beforeEach(() => {
      message = apiErrorMessage(i18n.t, new ApiError(404, 'not_found'));
    });

    it('shows the translated message for that code', () => {
      expect(message).toBe("We couldn't find what you were looking for.");
    });
  });

  describe('when the Rota is already Published', () => {
    beforeEach(() => {
      message = apiErrorMessage(i18n.t, new ApiError(409, apiErrorCode.rota_already_published));
    });

    it('says nothing about sending, as Copy Last Week and Draft with AI show it too', () => {
      expect(message).toBe("This Week's Rota is already Published.");
    });
  });

  describe('when the API responded without a code we recognise', () => {
    beforeEach(() => {
      message = apiErrorMessage(i18n.t, new ApiError(418, undefined));
    });

    it('falls back to the generic translated error', () => {
      expect(message).toBe('Something went wrong. Please try again.');
    });
  });

  describe('when the request never reached the API', () => {
    beforeEach(() => {
      message = apiErrorMessage(i18n.t, new TypeError('Failed to fetch'));
    });

    it('falls back to the generic translated error', () => {
      expect(message).toBe('Something went wrong. Please try again.');
    });
  });
});
