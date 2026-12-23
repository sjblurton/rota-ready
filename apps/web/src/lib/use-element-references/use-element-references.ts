import { useState } from 'react';

type Focusable = Pick<HTMLElement, 'focus'>;

export function elementRegistry<Target extends Focusable>(elements: Map<string, Target>) {
  return {
    register: (id: string) => (element: Target | null) => {
      if (!element) {
        return;
      }
      elements.set(id, element);
      return () => {
        elements.delete(id);
      };
    },
    find: (id: string) => elements.get(id),
    focus: (id: string) => {
      const element = elements.get(id);
      element?.focus();
      return element !== undefined;
    },
  };
}

export type ElementReferences = ReturnType<typeof useElementReferences>;

export function useElementReferences() {
  const [registry] = useState(() => elementRegistry(new Map<string, HTMLElement>()));
  return registry;
}
