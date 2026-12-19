import type { StaffMemberRole } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { roleAfterStaffMemberChange } from './role-after-staff-member-change';

const BAR = { id: 'bar', name: 'Bar' };
const HOST = { id: 'host', name: 'Host' };
const GRILL = { id: 'grill', name: 'Grill' };
const venueRoles = [
  { id: BAR.id, departmentId: 'front' },
  { id: HOST.id, departmentId: 'front' },
  { id: GRILL.id, departmentId: 'kitchen' },
];

describe('roleAfterStaffMemberChange', () => {
  let chosen: { usualRole: StaffMemberRole; roles: StaffMemberRole[] } | undefined;
  let currentRoleId: string;
  let roleId: string | null;

  beforeEach(() => {
    chosen = { usualRole: BAR, roles: [BAR, HOST] };
    currentRoleId = 'host';
  });

  function compute() {
    roleId = roleAfterStaffMemberChange({ chosen, venueRoles, departmentId: 'front', currentRoleId });
  }

  describe('when the new Staff Member works the chosen role', () => {
    beforeEach(compute);

    it('keeps the role', () => {
      expect(roleId).toBeNull();
    });
  });

  describe("when the new Staff Member doesn't work the chosen role", () => {
    beforeEach(() => {
      currentRoleId = 'grill';
      compute();
    });

    it('picks their usual role', () => {
      expect(roleId).toBe('bar');
    });
  });

  describe('when the new Staff Member works nothing in this department', () => {
    beforeEach(() => {
      chosen = { usualRole: GRILL, roles: [GRILL] };
      compute();
    });

    it('clears the role', () => {
      expect(roleId).toBe('');
    });
  });

  describe('when no Staff Member is chosen', () => {
    beforeEach(() => {
      chosen = undefined;
      compute();
    });

    it('clears the role', () => {
      expect(roleId).toBe('');
    });
  });
});
