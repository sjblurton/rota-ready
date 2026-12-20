import { Clock, Plus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { useUnavailableDayLabel } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type PhoneAddShiftTriggerProps = ComponentProps<'button'> & {
  label: string;
  unavailable: UnavailableDay | null;
};

export function PhoneAddShiftTrigger({ label, unavailable, className, ...buttonProps }: PhoneAddShiftTriggerProps) {
  const { t } = useTranslation();
  const unavailableLabel = useUnavailableDayLabel();
  return (
    <button
      type="button"
      aria-label={unavailable ? `${label}. ${unavailableLabel(unavailable)}` : label}
      className={cn(
        'flex min-h-11 w-full items-center justify-center gap-0.5 rounded-md text-xs font-semibold',
        !unavailable && 'bg-muted text-muted-foreground',
        unavailable?.allDay && 'border border-unavailable-border bg-unavailable text-unavailable-foreground',
        unavailable &&
          !unavailable.allDay &&
          'border border-unavailable-part-border bg-gradient-to-b from-unavailable to-muted text-unavailable-part-foreground',
        className,
      )}
      {...buttonProps}
    >
      {!unavailable && <Plus aria-hidden="true" className="size-4" />}
      {unavailable?.allDay && t('rota.phone.off')}
      {unavailable && !unavailable.allDay && <Clock aria-hidden="true" className="size-4" />}
    </button>
  );
}
