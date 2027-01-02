import { formatWeekRange } from '@rota-ready/shared';
import { Link } from '@tanstack/react-router';
import { CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { WeekArrow } from './week-arrow/week-arrow';

interface PhoneWeekHeadingProps {
  venueId: string;
  weekStart: string;
  previousWeekStart: string;
  nextWeekStart: string;
  thisWeekStart: string;
  today: string;
  department: string | undefined;
  headingRef: Ref<HTMLHeadingElement> | undefined;
}

export function PhoneWeekHeading({
  venueId,
  weekStart,
  previousWeekStart,
  nextWeekStart,
  thisWeekStart,
  today,
  department,
  headingRef,
}: PhoneWeekHeadingProps) {
  const { t } = useTranslation();
  const range = t('rota.phone.weekRange', formatWeekRange(weekStart, { today }));
  const isThisWeek = weekStart === thisWeekStart;

  return (
    <div className="@container -mx-(--page-gutter) flex items-center justify-between gap-1 px-1.5">
      <WeekArrow
        venueId={venueId}
        weekStart={previousWeekStart}
        department={department}
        label={t('rota.previousWeek')}
        icon={ChevronLeft}
      />
      <h2
        ref={headingRef}
        tabIndex={-1}
        aria-label={isThisWeek ? t('rota.weekOf', { date: range }) : undefined}
        className="flex flex-1 justify-center text-center text-2xl leading-tight font-bold text-balance"
      >
        {isThisWeek && range}
        {!isThisWeek && (
          <Link
            to="/venues/$venueId/rota/$weekStart"
            params={{ venueId, weekStart: thisWeekStart }}
            search={department ? { department } : {}}
            aria-label={t('rota.phone.weekHeadingLink', { range })}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-input px-2.5 py-1 shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 @max-[11rem]:gap-1 @max-[11rem]:px-1"
          >
            <span className="min-w-0">{range}</span>
            <CalendarCheck aria-hidden="true" className="size-5 shrink-0 text-primary @max-[11rem]:size-4" />
          </Link>
        )}
      </h2>
      <WeekArrow
        venueId={venueId}
        weekStart={nextWeekStart}
        department={department}
        label={t('rota.nextWeek')}
        icon={ChevronRight}
      />
    </div>
  );
}
