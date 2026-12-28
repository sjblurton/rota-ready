import { notifiedBy, type PublishResult } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { notifiedOf } from './notified-of';

const ANA = {
  staffMemberId: '0f8fad5b-d9cb-469f-a165-70867728950e',
  name: 'Ana',
  phone: null,
  staffLinkToken: 'token-ana',
};

describe('notifiedOf', () => {
  let result: PublishResult;

  describe('when the Owner tells the Staff Members', () => {
    beforeEach(() => {
      result = { notifiedBy: notifiedBy.owner, staffMembers: [ANA] };
    });

    it('lists the Staff Members', () => {
      expect(notifiedOf(result)).toEqual([ANA]);
    });
  });

  describe('when Rota Ready emails nobody', () => {
    beforeEach(() => {
      result = { notifiedBy: notifiedBy.rota_ready, emails: [] };
    });

    it('lists no emails', () => {
      expect(notifiedOf(result)).toEqual([]);
    });
  });
});
