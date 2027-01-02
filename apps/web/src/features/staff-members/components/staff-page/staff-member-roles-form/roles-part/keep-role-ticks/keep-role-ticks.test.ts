import { describe, expect, it } from 'vitest';
import { keepRoleTicks } from './keep-role-ticks';

const active = ['chef', 'floor', 'bar', 'cellar'];
const before = { roleIds: ['chef', 'floor'], usualRoleId: 'chef' };

describe('keepRoleTicks', () => {
  describe('when the Owner ticked and unticked Roles and somebody else added one', () => {
    const typed = { roleIds: ['chef', 'cellar'], usualRoleId: 'chef' };
    const theirs = { roleIds: ['chef', 'floor', 'bar'], usualRoleId: 'bar' };

    it('keeps both sets of changes', () => {
      expect(keepRoleTicks({ before, typed, theirs }, active).roleIds).toEqual(['chef', 'bar', 'cellar']);
    });

    it('takes their Usual Role', () => {
      expect(keepRoleTicks({ before, typed, theirs }, active).usualRoleId).toBe('bar');
    });
  });

  describe('when the Owner chose another Usual Role', () => {
    const typed = { roleIds: ['chef', 'floor'], usualRoleId: 'floor' };
    const theirs = { roleIds: ['chef', 'floor', 'bar'], usualRoleId: 'bar' };

    it("keeps the Owner's Usual Role", () => {
      expect(keepRoleTicks({ before, typed, theirs }, active).usualRoleId).toBe('floor');
    });
  });

  describe('when a Role the Owner ticked is no longer active', () => {
    const typed = { roleIds: ['chef', 'floor', 'door'], usualRoleId: 'door' };

    it('drops it', () => {
      expect(keepRoleTicks({ before, typed, theirs: before }, active).roleIds).toEqual(['chef', 'floor']);
    });

    it('falls back to their Usual Role', () => {
      expect(keepRoleTicks({ before, typed, theirs: before }, active).usualRoleId).toBe('chef');
    });
  });

  describe('when the Owner unticked their Usual Role and two Roles are left', () => {
    const typed = { roleIds: ['floor', 'bar'], usualRoleId: '' };

    it('leaves the Usual Role to be chosen', () => {
      expect(keepRoleTicks({ before, typed, theirs: before }, active).usualRoleId).toBe('');
    });
  });
});
