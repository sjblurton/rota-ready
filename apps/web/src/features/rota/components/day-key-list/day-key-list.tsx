import { CalendarX, Clock, Flag, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { markerIcon, todayClassName } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { KeySwatch } from '@/features/rota/components/key-swatch/key-swatch';

export function DayKeyList({ isForManager = false }: { isForManager?: boolean }) {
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
        {t('rota.dayKey.past')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-closed border-closed-border text-closed-foreground" icon={markerIcon.closed} />
        {t('rota.dayKey.closed')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="border-border" icon={Flag} />
        {t(isForManager ? 'rota.dayKey.bankHolidayAsManager' : 'rota.dayKey.bankHoliday')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch className="day-unavailable border-unavailable-border" icon={CalendarX} />
        {t('rota.dayKey.unavailableAllDay')}
      </li>
      <li className="flex items-center gap-2">
        <KeySwatch
          className={cn(
            'border-unavailable-part-border bg-linear-to-br from-unavailable from-50% to-50%',
            isPhone ? 'to-muted' : 'text-unavailable-part-foreground to-background',
          )}
          icon={isPhone ? Plus : Clock}
        />
        {t(isPhone ? 'rota.dayKey.unavailablePartDayPhone' : 'rota.dayKey.unavailablePartDay')}
      </li>
    </ul>
  );
}
