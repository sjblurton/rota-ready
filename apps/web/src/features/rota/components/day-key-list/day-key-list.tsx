import type { ParseKeys } from 'i18next';
import { CalendarX, Clock, Flag, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { markerIcon, todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { KeySwatch } from '@/features/rota/components/key-swatch/key-swatch';

const wordsShownTo = {
  owner: { past: 'rota.dayKey.past', bankHoliday: 'rota.dayKey.bankHoliday' },
  viewer: { past: 'rota.dayKey.pastForViewer', bankHoliday: 'rota.dayKey.bankHolidayForViewer' },
} as const satisfies Record<string, Record<'past' | 'bankHoliday', ParseKeys>>;

export function DayKeyList({ shownTo }: { shownTo: keyof typeof wordsShownTo }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  return (
    <ul aria-label={t('rota.dayKey.label')} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <li className="flex items-center gap-2">
        <KeySwatch className={cn('border-2', todayClassName)} icon={markerIcon.today} />
        {t('rota.dayKey.today')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-past border-past-border text-past-foreground" icon={markerIcon.past} />
        {t(wordsShownTo[shownTo].past)}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-closed border-closed-border text-closed-foreground" icon={markerIcon.closed} />
        {t('rota.dayKey.closed')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="border-border" icon={Flag} />
        {t(wordsShownTo[shownTo].bankHoliday)}
      </li>
      {shownTo === 'owner' && (
        <>
          <li className="flex items-center gap-2">
            <KeySwatch className="day-unavailable border-unavailable-border" icon={CalendarX} />
            {t('rota.dayKey.unavailableAllDay')}
          </li>
          <li className="flex items-center gap-2">
            <KeySwatch
              className={
                isPhone
                  ? 'border-unavailable-part-border bg-linear-to-br from-unavailable from-50% to-muted to-50%'
                  : 'day-unavailable-part border-unavailable-part-border'
              }
              icon={isPhone ? Plus : Clock}
            />
            {t(isPhone ? 'rota.dayKey.unavailablePartDayPhone' : 'rota.dayKey.unavailablePartDay')}
          </li>
        </>
      )}
    </ul>
  );
}
