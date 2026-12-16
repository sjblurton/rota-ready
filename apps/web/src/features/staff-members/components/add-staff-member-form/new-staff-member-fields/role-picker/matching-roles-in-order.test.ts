import type { Role, StaffMemberRole } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { matchingRolesInOrder } from './matching-roles-in-order';

const BAR = 'bar-department';
const KITCHEN = 'kitchen-department';

const chef: Role = { id: 'chef', name: 'Chef', departmentId: KITCHEN };
const porter: Role = { id: 'porter', name: 'Porter', departmentId: KITCHEN };
const barista: Role = { id: 'barista', name: 'Barista', departmentId: BAR };
const bartender: Role = { id: 'bartender', name: 'Bartender', departmentId: BAR };

describe('matchingRolesInOrder', () => {
  let typed: string;
  let activeRoles: Role[];
  let roles: StaffMemberRole[];
  let usualRole: StaffMemberRole | undefined;
  let otherRoles: StaffMemberRole[];
  let departmentInView: string | undefined;
  let names: string[];

  beforeEach(() => {
    typed = '';
    activeRoles = [chef, porter, barista, bartender];
    roles = activeRoles;
    usualRole = undefined;
    otherRoles = [];
    departmentInView = undefined;
  });

  function compute() {
    names = matchingRolesInOrder({
      typed,
      roles,
      activeRoles,
      staffMember: usualRole ? { usualRole, roles: otherRoles } : undefined,
      departmentInView,
    }).map(({ name }) => name);
  }

  describe('when there is no Staff Member', () => {
    beforeEach(compute);

    it('keeps the venue order', () => {
      expect(names).toEqual(['Chef', 'Porter', 'Barista', 'Bartender']);
    });
  });

  describe('when something is typed', () => {
    beforeEach(() => {
      typed = '  BAR ';
      compute();
    });

    it('keeps the names that contain it, ignoring case and spaces', () => {
      expect(names).toEqual(['Barista', 'Bartender']);
    });
  });

  describe('when the Staff Member has a usual role and other roles', () => {
    beforeEach(() => {
      usualRole = bartender;
      otherRoles = [porter];
      compute();
    });

    it('lists the usual role, then their other roles, then the rest', () => {
      expect(names).toEqual(['Bartender', 'Porter', 'Chef', 'Barista']);
    });
  });

  describe('when a department is in view', () => {
    beforeEach(() => {
      usualRole = chef;
      otherRoles = [barista];
      departmentInView = BAR;
      compute();
    });

    it('lists that department first, then the rest, each in the same order as before', () => {
      expect(names).toEqual(['Barista', 'Bartender', 'Chef', 'Porter']);
    });
  });

  describe('when a role is the Staff Member current role and no longer active', () => {
    beforeEach(() => {
      const former: StaffMemberRole = { id: 'former', name: 'Former' };
      roles = [...activeRoles, former];
      departmentInView = KITCHEN;
      compute();
    });

    it('lists it after the roles of the department in view', () => {
      expect(names).toEqual(['Chef', 'Porter', 'Barista', 'Bartender', 'Former']);
    });
  });
});
