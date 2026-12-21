import type { Role, StaffMemberRole } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { rolesToOffer } from './roles-to-offer';

describe('rolesToOffer', () => {
  let venueRoles: Role[];
  let onlyDepartment: string | undefined;
  let currentRole: StaffMemberRole | undefined;
  let offered: StaffMemberRole[];

  beforeEach(() => {
    venueRoles = [
      { id: 'r1', name: 'Chef', departmentId: 'kitchen' },
      { id: 'r2', name: 'Waiter', departmentId: 'floor' },
    ];
    onlyDepartment = undefined;
    currentRole = undefined;
  });

  function compute() {
    offered = rolesToOffer({ venueRoles, onlyDepartment, currentRole });
  }

  describe('when no department is asked for', () => {
    beforeEach(compute);

    it('offers every Role of the Venue', () => {
      expect(offered.map(({ id }) => id)).toEqual(['r1', 'r2']);
    });
  });

  describe('when one department is asked for', () => {
    beforeEach(() => {
      onlyDepartment = 'floor';
      compute();
    });

    it('offers only that department’s Roles', () => {
      expect(offered.map(({ id }) => id)).toEqual(['r2']);
    });
  });

  describe('when the current Role is outside the department asked for', () => {
    beforeEach(() => {
      onlyDepartment = 'floor';
      currentRole = { id: 'r1', name: 'Chef' };
      compute();
    });

    it('adds it after the others', () => {
      expect(offered.map(({ id }) => id)).toEqual(['r2', 'r1']);
    });
  });
});
