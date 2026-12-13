import { WEEKDAYS, type Department } from '@rota-ready/shared';
import { CloseDownTimeForm } from './close-down-time-form/close-down-time-form';
import { OpeningDayColumn } from './opening-day-column/opening-day-column';
import { WeekAtAGlance } from './week-at-a-glance/week-at-a-glance';

interface DepartmentUsualWeekProps {
  venueId: string;
  department: Department;
  hasShiftNeeds: boolean;
}

export function DepartmentUsualWeek({ venueId, department, hasShiftNeeds }: DepartmentUsualWeekProps) {
  const departmentRef = { venueId, departmentId: department.id };

  return (
    <div className="flex flex-col gap-6">
      <WeekAtAGlance department={departmentRef} />
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
        {WEEKDAYS.map((weekday) => (
          <OpeningDayColumn key={weekday} department={departmentRef} weekday={weekday} hasShiftNeeds={hasShiftNeeds} />
        ))}
      </ol>
      <CloseDownTimeForm key={department.id} venueId={venueId} department={department} />
    </div>
  );
}
