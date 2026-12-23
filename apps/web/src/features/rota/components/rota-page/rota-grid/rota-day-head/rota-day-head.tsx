import { TableHead } from '@/shadcn/components/ui/table';
import { cn } from '@/shadcn/lib/utils';
import { todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { RotaDaySheetButton } from './rota-day-sheet-button/rota-day-sheet-button';

export function RotaDayHead({ day }: { day: RotaDay }) {
  return (
    <TableHead
      className={cn('h-auto py-2 align-top', tintOf(day), day.isToday && cn('border-t-4 border-x-2', todayClassName))}
    >
      <RotaDaySheetButton day={day} />
    </TableHead>
  );
}
