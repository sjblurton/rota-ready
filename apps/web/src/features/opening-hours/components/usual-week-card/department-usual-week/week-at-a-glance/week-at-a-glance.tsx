import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { GlanceAxis } from './glance-axis/glance-axis';
import { GlanceDayRow } from './glance-day-row/glance-day-row';
import { GlanceKey } from './glance-key/glance-key';
import { weekGlance } from './week-glance-layout/week-glance-layout';
import {
  departmentsQuery,
  type DepartmentRef,
} from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';

export function WeekAtAGlance({ department }: { department: DepartmentRef }) {
  const { t } = useTranslation();
  const { data: openingHours } = useSuspenseQuery(openingHoursQuery(department));
  const { data: departments } = useSuspenseQuery(departmentsQuery(department.venueId));
  const closeDownMinutes = departments.find(({ id }) => id === department.departmentId)?.closeDownMinutes ?? 0;
  const glance = weekGlance(openingHours, closeDownMinutes);

  return (
    <figure aria-label={t('openingHours.glance.label')} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <GlanceAxis ticks={glance.ticks} />
        <ol aria-label={t('openingHours.glance.days')} className="flex flex-col gap-1">
          {glance.days.map((day) => (
            <GlanceDayRow key={day.weekday} day={day} ticks={glance.ticks} closeDownMinutes={closeDownMinutes} />
          ))}
        </ol>
      </div>
      <GlanceKey />
    </figure>
  );
}
