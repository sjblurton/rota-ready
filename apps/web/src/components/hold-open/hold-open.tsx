import type { ComponentProps, ReactNode } from 'react';
import { CountHoldsContext, IsHeldOpenContext } from '@/lib/hold-open/hold-open';

type HoldOpenProps = {
  isHeld: boolean;
  countHolds: ComponentProps<typeof CountHoldsContext>['value'];
  children: ReactNode;
};

export function HoldOpen({ isHeld, countHolds, children }: HoldOpenProps) {
  return (
    <CountHoldsContext value={countHolds}>
      <IsHeldOpenContext value={isHeld}>{children}</IsHeldOpenContext>
    </CountHoldsContext>
  );
}
