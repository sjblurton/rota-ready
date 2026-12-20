import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { type GlanceTick } from '../week-glance-layout/week-glance-layout';

function alignment(leftPercent: number) {
  if (leftPercent <= 0) {
    return 'translate-x-0';
  }
  if (leftPercent >= 100) {
    return '-translate-x-full';
  }
  return '-translate-x-1/2';
}

export function GlanceAxis({ ticks }: { ticks: GlanceTick[] }) {
  const { t } = useTranslation();

  return (
    <div aria-hidden className="grid grid-cols-[3rem_1fr] gap-2 text-xs text-muted-foreground">
      <span />
      <div className="relative h-4">
        {ticks.map(({ time, leftPercent, isMidnight }) => (
          <span
            key={leftPercent}
            className={cn(
              'absolute top-0 whitespace-nowrap',
              alignment(leftPercent),
              isMidnight && 'font-semibold text-foreground',
            )}
            style={{ left: `${leftPercent}%` }}
          >
            {isMidnight ? t('openingHours.glance.midnight') : t('openingHours.glance.tick', { time })}
          </span>
        ))}
      </div>
    </div>
  );
}
