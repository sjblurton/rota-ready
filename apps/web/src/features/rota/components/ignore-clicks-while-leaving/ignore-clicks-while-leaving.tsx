import type { MouseEvent, ReactNode } from 'react';
import { useIsLeavingRota } from './use-is-leaving-rota/use-is-leaving-rota';

export function IgnoreClicksWhileLeaving({ children }: { children: ReactNode }) {
  const isLeavingRota = useIsLeavingRota();

  function ignore(event: MouseEvent<HTMLElement>) {
    const isOnThePage = event.target instanceof Node && event.currentTarget.contains(event.target);
    if (!isLeavingRota || !isOnThePage) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className="contents" onClickCapture={ignore}>
      {children}
    </div>
  );
}
