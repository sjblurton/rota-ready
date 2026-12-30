import { CalendarX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UnavailableDayLines } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-lines/unavailable-day-lines';
import { useUnavailableDayLabel } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type UnavailableDayNoticeProps = {
  venueId: string;
  name: string;
  unavailable: UnavailableDay;
  clashShown: boolean;
};

export function UnavailableDayNotice({ venueId, name, unavailable, clashShown }: UnavailableDayNoticeProps) {
  const { t } = useTranslation();
  const unavailableLabel = useUnavailableDayLabel();
  if (clashShown && !unavailable.allDay) {
    return null;
  }
  if (!unavailable.allDay) {
    return (
      <p className="rounded-md bg-unavailable px-3 py-2 text-sm font-semibold text-unavailable-foreground">
        {unavailableLabel(unavailable)}
      </p>
    );
  }
  const hasNote = unavailable.dates.some(({ note }) => Boolean(note));
  if (clashShown && !hasNote) {
    return null;
  }
  return (
    <div className="flex items-start gap-2 rounded-md border border-unavailable-border bg-unavailable px-3 py-2 text-sm text-unavailable-foreground">
      <CalendarX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>
        {!clashShown && <p className="font-semibold">{t('rota.phone.unavailableNotice', { name })}</p>}
        <UnavailableDayLines venueId={venueId} unavailable={unavailable} onlyWithNotes={clashShown} />
      </div>
    </div>
  );
}
