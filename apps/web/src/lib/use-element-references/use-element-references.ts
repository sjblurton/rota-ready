import { useState } from 'react';

type Focusable = Pick<HTMLElement, 'focus'>;

export function elementRegistry(elements: Map<string, Focusable>) {
  return {
    register: (id: string) => (element: Focusable | null) => {
      if (!element) {
        return;
      }
      elements.set(id, element);
      return () => {
        elements.delete(id);
      };
    },
    focus: (id: string) => {
      const element = elements.get(id);
      element?.focus();
      return element !== undefined;
    },
  };
}

export function useElementReferences() {
  const [registry] = useState(() => elementRegistry(new Map()));
  return registry;
}
