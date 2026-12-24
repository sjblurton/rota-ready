import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { SwipingOffContext } from '@/features/rota/hooks/swiping-off/swiping-off';
import { useSwipeWeeks } from './use-swipe-weeks';

interface SwipeWeeksProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function SwipeWeeks({ rotaRef, children }: SwipeWeeksProps) {
  const isPhone = usePhoneLayout();
  const { handlers, touchActionClassName, holdSwipingOff } = useSwipeWeeks(rotaRef);
  return (
    <SwipingOffContext value={holdSwipingOff}>
      <div
        className={isPhone ? `flex min-h-[70svh] flex-col gap-1 ${touchActionClassName}` : 'flex flex-col gap-4'}
        {...(isPhone && handlers)}
      >
        {children}
      </div>
    </SwipingOffContext>
  );
}
