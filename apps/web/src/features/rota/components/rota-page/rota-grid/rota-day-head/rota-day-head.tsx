import { TableHead } from '@/shadcn/components/ui/table';
import { cn } from '@/shadcn/lib/utils';
import { todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { RotaDaySheetButton } from './rota-day-sheet-button/rota-day-sheet-button';

interface RotaDayHeadProps {
  rotaRef: RotaRef;
  today: string;
  day: RotaDay;
}

export function RotaDayHead({ rotaRef, today, day }: RotaDayHeadProps) {
  return (
    <TableHead
      className={cn('h-auto py-2 align-top', tintOf(day), day.isToday && cn('border-t-4 border-x-2', todayClassName))}
    >
      <RotaDaySheetButton rotaRef={rotaRef} today={today} day={day} />
    </TableHead>
  );
}
