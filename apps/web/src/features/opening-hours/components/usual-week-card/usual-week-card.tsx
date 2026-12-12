import { WEEKDAYS, type Department, type Weekday } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { CloseDownTimeForm } from '@/features/opening-hours/components/close-down-time-form/close-down-time-form';
import { EditOpeningHoursDialog } from '@/features/opening-hours/components/edit-opening-hours-dialog/edit-opening-hours-dialog';
import { openingHoursBarSegments } from '@/features/opening-hours/utils/opening-hours-bar/opening-hours-bar';
import { useOpeningDay, type DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DayShiftNeeds } from '@/features/shift-needs/components/day-shift-needs/day-shift-needs';
import { useVenueHasShiftNeeds } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

function usualWeekDescriptionKey(withDepartments: boolean, withShiftNeeds: boolean) {
  if (withDepartments) {
    return withShiftNeeds
      ? 'openingHours.usualWeek.departmentsDescription_shiftNeeds'
      : 'openingHours.usualWeek.departmentsDescription';
  }
  return withShiftNeeds ? 'openingHours.usualWeek.description_shiftNeeds' : 'openingHours.usualWeek.description';
}

export function UsualWeekCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hasShiftNeeds = useVenueHasShiftNeeds(venueId);
  const [chosenId, setChosenId] = useState<string>();
  const [first] = departments;
  const shown = departments.find(({ id }) => id === chosenId) ?? first;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('openingHours.usualWeek.title')}</h2>
        </CardTitle>
        <CardDescription>
          {t(usualWeekDescriptionKey(departments.length > 1, hasShiftNeeds))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {departments.length > 1 && shown ? (
          <Tabs value={shown.id} onValueChange={setChosenId}>
            <TabsList aria-label={t('openingHours.usualWeek.departmentTabs')} className="h-auto flex-wrap">
              {departments.map((department) => (
                <TabsTrigger key={department.id} value={department.id}>
                  {department.name}
                </TabsTrigger>
              ))}
            </TabsList>
            {departments.map((department) => (
              <TabsContent key={department.id} value={department.id} className="pt-2">
                <DepartmentUsualWeek venueId={venueId} department={department} hasShiftNeeds={hasShiftNeeds} />
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          first && <DepartmentUsualWeek venueId={venueId} department={first} hasShiftNeeds={hasShiftNeeds} />
        )}
      </CardContent>
    </Card>
  );
}

interface DepartmentUsualWeekProps {
  venueId: string;
  department: Department;
  hasShiftNeeds: boolean;
}

function DepartmentUsualWeek({ venueId, department, hasShiftNeeds }: DepartmentUsualWeekProps) {
  const departmentRef = { venueId, departmentId: department.id };

  return (
    <div className="flex flex-col gap-6">
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
        {WEEKDAYS.map((weekday) => (
          <OpeningDayColumn key={weekday} department={departmentRef} weekday={weekday} hasShiftNeeds={hasShiftNeeds} />
        ))}
      </ol>
      <CloseDownTimeForm key={department.id} venueId={venueId} department={department} />
    </div>
  );
}

interface OpeningDayColumnProps {
  department: DepartmentRef;
  weekday: Weekday;
  hasShiftNeeds: boolean;
}

function OpeningDayColumn({ department, weekday, hasShiftNeeds }: OpeningDayColumnProps) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const closed = periods.length === 0;

  return (
    <li
      aria-label={t(`openingHours.weekday.${weekday}`)}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border p-2',
        closed && 'bg-muted/50 text-muted-foreground',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold break-words">{t(`openingHours.weekday.${weekday}`)}</h3>
        <EditOpeningHoursDialog department={department} weekday={weekday} hasShiftNeeds={hasShiftNeeds} />
      </div>
      <div aria-hidden className="relative h-3 overflow-hidden rounded-sm bg-muted">
        {openingHoursBarSegments(periods).map(({ leftPercent, widthPercent }) => (
          <div
            key={leftPercent}
            className="absolute inset-y-0 rounded-sm bg-primary"
            style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
          />
        ))}
      </div>
      {closed ? (
        <p className="text-sm">{t('openingHours.closedEveryWeek')}</p>
      ) : (
        <ul className="flex flex-col text-sm">
          {periods.map(({ opensAt, closesAt }) => (
            <li key={opensAt}>{t('openingHours.period', { opensAt, closesAt })}</li>
          ))}
        </ul>
      )}
      {hasShiftNeeds && <DayShiftNeeds department={department} weekday={weekday} />}
    </li>
  );
}
