import { useNavigate, useSearch } from '@tanstack/react-router';

export const prototypeVariants = {
  A: 'Wide dialog',
  B: 'Side sheet',
  C: 'Bottom drawer',
} as const;

export type PrototypeVariant = keyof typeof prototypeVariants;

const order: PrototypeVariant[] = ['A', 'B', 'C'];

export function usePrototypeVariant() {
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const variant: PrototypeVariant = search.variant ?? 'A';

  function step(by: 1 | -1) {
    const next = order[(order.indexOf(variant) + by + order.length) % order.length];
    void navigate({ to: '.', search: (previous) => ({ ...previous, variant: next }), replace: true });
  }

  return { variant, name: prototypeVariants[variant], step };
}
