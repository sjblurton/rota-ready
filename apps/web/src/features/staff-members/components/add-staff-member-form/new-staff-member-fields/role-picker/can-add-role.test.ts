import { ROLE_NAME_MAX_LENGTH, type StaffMemberRole } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { canAddRole } from './can-add-role';

describe('canAddRole', () => {
  let typed: string;
  let roles: StaffMemberRole[];
  let venueRoles: StaffMemberRole[];
  let canAdd: boolean;

  beforeEach(() => {
    typed = 'Barista';
    roles = [{ id: 'r1', name: 'Chef' }];
    venueRoles = [{ id: 'r1', name: 'Chef' }];
  });

  function compute() {
    canAdd = canAddRole({ typed, roles, venueRoles });
  }

  describe('when the typed name is new', () => {
    beforeEach(compute);

    it('can add it', () => {
      expect(canAdd).toBe(true);
    });
  });

  describe('when nothing is typed', () => {
    beforeEach(() => {
      typed = '';
      compute();
    });

    it('cannot add', () => {
      expect(canAdd).toBe(false);
    });
  });

  describe('when the typed name is as long as a role name can be', () => {
    beforeEach(() => {
      typed = 'a'.repeat(ROLE_NAME_MAX_LENGTH);
      compute();
    });

    it('can add it', () => {
      expect(canAdd).toBe(true);
    });
  });

  describe('when the typed name is one character too long', () => {
    beforeEach(() => {
      typed = 'a'.repeat(ROLE_NAME_MAX_LENGTH + 1);
      compute();
    });

    it('cannot add it', () => {
      expect(canAdd).toBe(false);
    });
  });

  describe('when a listed role has the name in other letter case', () => {
    beforeEach(() => {
      typed = 'CHEF';
      venueRoles = [];
      compute();
    });

    it('cannot add it', () => {
      expect(canAdd).toBe(false);
    });
  });

  describe('when only a role elsewhere in the venue has the name', () => {
    beforeEach(() => {
      typed = 'Barista';
      venueRoles = [{ id: 'r2', name: 'barista' }];
      compute();
    });

    it('cannot add it', () => {
      expect(canAdd).toBe(false);
    });
  });
});
