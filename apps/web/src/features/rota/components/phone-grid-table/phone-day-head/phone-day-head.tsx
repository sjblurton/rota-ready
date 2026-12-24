import type { ReactNode } from 'react';
import { cn } from '@/shadcn/lib/utils';
import { todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { PhoneDayHeadLabel } from '@/features/rota/components/phone-day-head-label/phone-day-head-label';

export type RenderDayHead = (day: RotaDay) => ReactNode;

interface PhoneDayHeadProps {
  day: RotaDay;
  renderDayHead: RenderDayHead | undefined;
}

export function PhoneDayHead({ day, renderDayHead }: PhoneDayHeadProps) {
  return (
    <th
      scope="col"
      className={cn(
        'h-auto border-b px-0 py-1 text-center align-top text-xs font-normal',
        tintOf(day),
        day.isToday && cn(todayClassName, 'border-b-border [--muted-foreground:var(--today-foreground)]'),
      )}
    >
      {renderDayHead ? renderDayHead(day) : <PhoneDayHeadLabel day={day} />}
    </th>
  );
}
