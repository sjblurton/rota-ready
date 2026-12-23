import { Flag } from 'lucide-react';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { markerIcon } from '@/features/rota/components/rota-day-markers/rota-day-markers';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';

interface DayMark {
  isOn: (day: RotaDay) => boolean;
  render: (day: RotaDay, t: TFunction) => ReactNode;
}

const Past = markerIcon.past;
const Closed = markerIcon.closed;

const dayMarks: Record<'today' | 'past' | 'closed' | 'bankHoliday', DayMark> = {
  today: {
    isOn: ({ isToday }) => isToday,
    render: (_day, t) => <span className="sr-only">{t('rota.day.today')}</span>,
  },
  past: {
    isOn: ({ isPast }) => isPast,
    render: (_day, t) => <Past role="img" aria-label={t('rota.day.past')} className="size-3" />,
  },
  closed: {
    isOn: ({ isClosed }) => isClosed,
    render: (_day, t) => <Closed role="img" aria-label={t('rota.day.closed')} className="size-3" />,
  },
  bankHoliday: {
    isOn: ({ bankHolidayTitle }) => Boolean(bankHolidayTitle),
    render: ({ bankHolidayTitle }, t) => (
      <Flag role="img" aria-label={t('rota.day.bankHoliday', { title: bankHolidayTitle })} className="size-3" />
    ),
  },
};

const markOrder = ['today', 'past', 'closed', 'bankHoliday'] as const;

export function DayHeadMarks({ day }: { day: RotaDay }) {
  const { t } = useTranslation();
  return (
    <span className="flex min-h-3 items-center justify-center gap-0.5">
      {markOrder
        .filter((name) => dayMarks[name].isOn(day))
        .map((name) => (
          <span key={name} className="contents">
            {dayMarks[name].render(day, t)}
          </span>
        ))}
    </span>
  );
}
