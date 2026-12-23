import { beforeEach, describe, expect, it, vi } from 'vitest';
import { elementRegistry } from './use-element-references';

describe('elementRegistry', () => {
  let registry: ReturnType<typeof elementRegistry>;
  let chef: { focus: () => void };
  let porter: { focus: () => void };
  let removePorter: (() => void) | undefined;

  beforeEach(() => {
    registry = elementRegistry(new Map());
    chef = { focus: vi.fn() };
    porter = { focus: vi.fn() };
    registry.register('chef')(chef);
    removePorter = registry.register('porter')(porter);
  });

  describe('when the element asked for is on screen', () => {
    let isFocused: boolean;

    beforeEach(() => {
      isFocused = registry.focus('porter');
    });

    it('focuses only that element', () => {
      expect(porter.focus).toHaveBeenCalledOnce();
      expect(chef.focus).not.toHaveBeenCalled();
    });

    it('says it did', () => {
      expect(isFocused).toBe(true);
    });

    it('hands the element over to a caller that needs more than focus', () => {
      expect(registry.find('porter')).toBe(porter);
    });
  });

  describe('when the element has been removed', () => {
    let isFocused: boolean;

    beforeEach(() => {
      removePorter?.();
      isFocused = registry.focus('porter');
    });

    it('says it focused nothing, so the caller can fall back', () => {
      expect(isFocused).toBe(false);
      expect(porter.focus).not.toHaveBeenCalled();
    });
  });

  describe('when the element comes back somewhere else', () => {
    let moved: { focus: () => void };

    beforeEach(() => {
      moved = { focus: vi.fn() };
      removePorter?.();
      registry.register('porter')(moved);
      registry.focus('porter');
    });

    it('focuses the new one', () => {
      expect(moved.focus).toHaveBeenCalledOnce();
    });
  });
});
