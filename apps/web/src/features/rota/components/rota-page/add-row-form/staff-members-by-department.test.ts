import { beforeEach, describe, expect, it } from 'vitest';
import { staffMembersByDepartment } from './staff-members-by-department';

const bar = { id: 'role-bar' };
const kitchen = { id: 'role-kitchen' };
const ana = { id: 'ana', roles: [bar] };
const ben = { id: 'ben', roles: [kitchen] };
const cat = { id: 'cat', roles: [bar, kitchen] };
const dan = { id: 'dan', roles: [] };

describe('staffMembersByDepartment', () => {
  let staffMembersOnRotaIds: string[];
  let result: ReturnType<typeof staffMembersByDepartment<typeof ana>>;

  beforeEach(() => {
    staffMembersOnRotaIds = [];
  });

  function split() {
    result = staffMembersByDepartment({
      staffMembers: [ana, ben, cat, dan],
      staffMembersOnRotaIds,
      departmentRoleIds: [bar.id],
    });
  }

  describe('when nobody is on the rota', () => {
    beforeEach(split);

    it('puts people who work a role of the department in the department', () => {
      expect(result.inDepartment).toEqual([ana, cat]);
    });

    it('puts everyone else elsewhere', () => {
      expect(result.elsewhere).toEqual([ben, dan]);
    });

    it('lists everyone as not on the rota', () => {
      expect(result.notOnRota).toEqual([ana, ben, cat, dan]);
    });
  });

  describe('when some people are already on the rota', () => {
    beforeEach(() => {
      staffMembersOnRotaIds = ['ana', 'ben'];
      split();
    });

    it('leaves them out of every list', () => {
      expect(result).toEqual({ notOnRota: [cat, dan], inDepartment: [cat], elsewhere: [dan] });
    });
  });
});
