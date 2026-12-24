import { Plus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { useUnavailableDayLabel } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type PhoneAddShiftTriggerProps = ComponentProps<'button'> & {
  label: string;
  rotaDay: RotaDay;
  unavailable: UnavailableDay | null;
};

const boxClassNames = {
  closed: 'bg-closed text-closed-border/60',
  off: 'bg-unavailable text-lg font-semibold text-unavailable-foreground',
  partDay: 'bg-linear-to-br from-unavailable from-50% to-muted to-50% text-muted-foreground',
  past: 'bg-background text-muted-foreground/60',
  free: 'bg-muted text-muted-foreground/60',
};

function boxOf({ isClosed, isPast }: RotaDay, unavailable: UnavailableDay | null): keyof typeof boxClassNames {
  if (isClosed) {
    return 'closed';
  }
  if (unavailable) {
    return unavailable.allDay ? 'off' : 'partDay';
  }
  return isPast ? 'past' : 'free';
}

export function PhoneAddShiftTrigger({
  label,
  rotaDay,
  unavailable,
  className,
  ...buttonProps
}: PhoneAddShiftTriggerProps) {
  const { t } = useTranslation();
  const unavailableLabel = useUnavailableDayLabel();
  const box = boxOf(rotaDay, unavailable);
  return (
    <button
      type="button"
      aria-label={unavailable ? `${label}. ${unavailableLabel(unavailable)}` : label}
      className={cn(
        'flex min-h-13 w-full flex-1 items-center justify-center rounded-md',
        boxClassNames[box],
        className,
      )}
      {...buttonProps}
    >
      {box === 'off' ? t('rota.phone.off') : <Plus aria-hidden="true" className="size-4" />}
    </button>
  );
}
