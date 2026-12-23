import type { Role } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { mergeTargets } from './merge-targets';

const chef: Role = { id: 'chef', name: 'Chef', departmentId: 'kitchen' };
const porter: Role = { id: 'porter', name: 'Porter', departmentId: 'kitchen' };
const server: Role = { id: 'server', name: 'Server', departmentId: 'bar' };

describe('mergeTargets', () => {
  describe('when another Role shares the Department', () => {
    let targets: Role[];

    beforeEach(() => {
      targets = mergeTargets([chef, porter, server], chef);
    });

    it('offers only that Role', () => {
      expect(targets).toEqual([porter]);
    });
  });

  describe('when the Role is alone in its Department', () => {
    let targets: Role[];

    beforeEach(() => {
      targets = mergeTargets([chef, porter, server], server);
    });

    it('offers none', () => {
      expect(targets).toEqual([]);
    });
  });
});
