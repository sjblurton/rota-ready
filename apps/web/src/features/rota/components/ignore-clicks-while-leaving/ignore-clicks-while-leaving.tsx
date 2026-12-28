import type { MouseEvent, ReactNode } from 'react';
import { useIsLeaving, type Leavable } from './use-is-leaving/use-is-leaving';

interface IgnoreClicksWhileLeavingProps {
  leaving: Leavable;
  children: ReactNode;
}

export function IgnoreClicksWhileLeaving({ leaving, children }: IgnoreClicksWhileLeavingProps) {
  const isLeaving = useIsLeaving(leaving);

  function ignore(event: MouseEvent<HTMLElement>) {
    const isOnThePage = event.target instanceof Node && event.currentTarget.contains(event.target);
    if (!isLeaving || !isOnThePage) {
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
