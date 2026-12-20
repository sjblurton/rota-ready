import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useSwipeWeeks } from './use-swipe-weeks';

interface SwipeWeeksProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function SwipeWeeks({ rotaRef, children }: SwipeWeeksProps) {
  const isPhone = usePhoneLayout();
  const { handlers, touchActionClassName } = useSwipeWeeks(rotaRef);
  if (!isPhone) {
    return <div className="flex flex-col gap-4">{children}</div>;
  }
  return (
    <div className={`flex min-h-[70svh] flex-col gap-4 ${touchActionClassName}`} {...handlers}>
      {children}
    </div>
  );
}
