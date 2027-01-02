import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useElementReferences, type ElementReferences } from './use-element-references';

function button() {
  const element = document.createElement('button');
  document.body.append(element);
  return element;
}

describe('useElementReferences', () => {
  let registry: ElementReferences;
  let chef: HTMLButtonElement;
  let porter: HTMLButtonElement;
  let removePorter: (() => void) | undefined;

  beforeEach(() => {
    registry = renderHook(() => useElementReferences()).result.current;
    chef = button();
    porter = button();
    registry.register('chef')(chef);
    removePorter = registry.register('porter')(porter);
  });

  afterEach(() => {
    cleanup();
    document.body.replaceChildren();
  });

  describe('when the element asked for is on screen', () => {
    let isFocused: boolean;

    beforeEach(() => {
      isFocused = registry.focus('porter');
    });

    it('focuses that element', () => {
      expect(document.activeElement).toBe(porter);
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
      chef.focus();
      isFocused = registry.focus('porter');
    });

    it('says it focused nothing, so the caller can fall back', () => {
      expect(isFocused).toBe(false);
    });

    it('leaves focus where it was', () => {
      expect(document.activeElement).toBe(chef);
    });
  });

  describe('when the element comes back somewhere else', () => {
    let moved: HTMLButtonElement;

    beforeEach(() => {
      moved = button();
      removePorter?.();
      registry.register('porter')(moved);
      registry.focus('porter');
    });

    it('focuses the new one', () => {
      expect(document.activeElement).toBe(moved);
    });
  });
});
