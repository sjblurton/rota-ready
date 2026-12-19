import { CalendarX, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UnavailableDayLines } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-lines/unavailable-day-lines';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type UnavailableDayNoticeProps = { venueId: string; name: string; unavailable: UnavailableDay };

export function UnavailableDayNotice({ venueId, name, unavailable }: UnavailableDayNoticeProps) {
  const { t } = useTranslation();
  const Icon = unavailable.allDay ? CalendarX : Clock;
  return (
    <div className="flex items-start gap-2 rounded-md border border-unavailable-border bg-unavailable px-3 py-2 text-sm text-unavailable-foreground">
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="font-semibold">{t('rota.phone.unavailableNotice', { name })}</p>
        <UnavailableDayLines venueId={venueId} unavailable={unavailable} />
      </div>
    </div>
  );
}
