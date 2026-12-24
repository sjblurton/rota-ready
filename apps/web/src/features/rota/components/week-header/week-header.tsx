import { addDays, formatLocalDate } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { WeekLink } from './week-link/week-link';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { PhoneWeekHeading } from './phone-week-heading/phone-week-heading';

interface WeekHeaderProps {
  venueId: string;
  weekStart: string;
  thisWeekStart: string;
  today: string;
  department: string | undefined;
  headingRef?: Ref<HTMLHeadingElement>;
}

export function WeekHeader({ venueId, weekStart, thisWeekStart, today, department, headingRef }: WeekHeaderProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();

  if (isPhone) {
    return (
      <PhoneWeekHeading
        venueId={venueId}
        weekStart={weekStart}
        thisWeekStart={thisWeekStart}
        today={today}
        department={department}
        headingRef={headingRef}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        {t('rota.weekOf', { date: formatLocalDate(weekStart, { withYear: true }) })}
      </h2>
      <div className="flex flex-wrap gap-2">
        <WeekLink venueId={venueId} weekStart={addDays(weekStart, -7)} department={department}>
          {t('rota.previousWeek')}
        </WeekLink>
        {weekStart !== thisWeekStart && (
          <WeekLink venueId={venueId} weekStart={thisWeekStart} department={department}>
            {t('rota.today')}
          </WeekLink>
        )}
        <WeekLink venueId={venueId} weekStart={addDays(weekStart, 7)} department={department}>
          {t('rota.nextWeek')}
        </WeekLink>
      </div>
    </div>
  );
}
