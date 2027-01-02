import type { StaffMemberRole } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { shiftRoleOptions } from './shift-role-options';

const BAR = { id: 'bar', name: 'Bar' };
const GRILL = { id: 'grill', name: 'Grill' };
const HOST = { id: 'host', name: 'Host' };
const FRONT = 'front';
const KITCHEN = 'kitchen';
const venueRoles = [
  { id: BAR.id, departmentId: FRONT },
  { id: HOST.id, departmentId: FRONT },
  { id: GRILL.id, departmentId: KITCHEN },
];

describe('shiftRoleOptions', () => {
  let chosenStaffMember: { usualRole: StaffMemberRole; roles: StaffMemberRole[] } | undefined;
  let currentRole: StaffMemberRole | undefined;
  let isTheShiftsOwnPerson: boolean;
  let result: ReturnType<typeof shiftRoleOptions>;

  beforeEach(() => {
    chosenStaffMember = { usualRole: BAR, roles: [BAR] };
    currentRole = undefined;
    isTheShiftsOwnPerson = false;
  });

  function compute() {
    result = shiftRoleOptions({
      chosenStaffMember,
      venueRoles,
      departmentId: FRONT,
      currentRole,
      isTheShiftsOwnPerson,
    });
  }

  describe('when no Staff Member is chosen', () => {
    beforeEach(() => {
      chosenStaffMember = undefined;
      compute();
    });

    it('has no roles, nothing to give and no "no role here" state', () => {
      expect(result).toMatchObject({ roles: [], rolesToGive: [], hasNoRoleHere: false });
    });
  });

  describe('when the Staff Member works one role here', () => {
    beforeEach(compute);

    it('lists their role and offers the other roles of the department to give', () => {
      expect(result.roles).toEqual([BAR]);
      expect(result.rolesToGive).toEqual([{ id: HOST.id, departmentId: FRONT }]);
    });

    it('knows which roles are theirs', () => {
      expect([result.isOneOfTheirRoles('bar'), result.isOneOfTheirRoles('host'), result.isOneOfTheirRoles('')]).toEqual(
        [true, false, false],
      );
    });
  });

  describe('when the Staff Member works no role in this department', () => {
    beforeEach(() => {
      chosenStaffMember = { usualRole: GRILL, roles: [GRILL] };
      compute();
    });

    it('has no role here and offers every role of the department', () => {
      expect(result.hasNoRoleHere).toBe(true);
      expect(result.rolesToGive.map(({ id }) => id)).toEqual(['bar', 'host']);
    });
  });

  describe("when the Shift's own person has a role they no longer work", () => {
    beforeEach(() => {
      currentRole = HOST;
      isTheShiftsOwnPerson = true;
      compute();
    });

    it('keeps the Shift role in the list and does not offer to give it', () => {
      expect(result.roles).toEqual([BAR, HOST]);
      expect(result.rolesToGive).toEqual([]);
    });
  });

  describe("when another person is picked for a Shift that has a role they don't work", () => {
    beforeEach(() => {
      currentRole = HOST;
      compute();
    });

    it('does not carry the Shift role over', () => {
      expect(result.roles).toEqual([BAR]);
    });
  });
});
