import type { Role } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { roleChanges } from './role-changes';

const chef: Role = { id: 'chef', name: 'Chef', departmentId: 'kitchen' };

describe('roleChanges', () => {
  describe('when only spaces are added to the name', () => {
    let changes: ReturnType<typeof roleChanges>;

    beforeEach(() => {
      changes = roleChanges(chef, { name: ' Chef ', departmentId: 'kitchen' });
    });

    it('sends nothing', () => {
      expect(changes).toEqual({ name: undefined, departmentId: undefined });
    });
  });

  describe('when the name and the Department differ', () => {
    let changes: ReturnType<typeof roleChanges>;

    beforeEach(() => {
      changes = roleChanges(chef, { name: 'Cook ', departmentId: 'bar' });
    });

    it('sends both', () => {
      expect(changes).toEqual({ name: 'Cook', departmentId: 'bar' });
    });
  });
});
