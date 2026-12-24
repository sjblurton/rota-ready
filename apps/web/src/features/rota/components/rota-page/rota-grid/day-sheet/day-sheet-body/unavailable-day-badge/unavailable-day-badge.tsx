import { CalendarX, Clock } from 'lucide-react';
import { cn } from '@/shadcn/lib/utils';
import { useUnavailableDayLabel } from '../../../unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '../../../unavailable-on-rota/unavailable-on-rota';

export function UnavailableDayBadge({ unavailable }: { unavailable: UnavailableDay }) {
  const unavailableLabel = useUnavailableDayLabel();
  const Icon = unavailable.allDay ? CalendarX : Clock;
  return (
    <p
      className={cn(
        'flex w-fit items-center gap-1 rounded-sm border px-1 text-xs font-semibold',
        unavailable.allDay
          ? 'border-unavailable-border bg-unavailable text-unavailable-foreground'
          : 'border-unavailable-part-border bg-unavailable text-unavailable-part-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {unavailableLabel(unavailable)}
    </p>
  );
}
