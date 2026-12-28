import type { ReactNode } from 'react';
import { useIsLeavingRota } from './use-is-leaving-rota/use-is-leaving-rota';

export function InertWhileLeaving({ children }: { children: ReactNode }) {
  const isLeavingRota = useIsLeavingRota();
  return (
    <div className="contents" inert={isLeavingRota}>
      {children}
    </div>
  );
}
