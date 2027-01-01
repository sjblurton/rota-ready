import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DepartmentUsualWeek } from './department-usual-week/department-usual-week';
import { useVenueHasShiftNeeds } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

type UsualWeekContents = { withDepartments: boolean; withShiftNeeds: boolean };

function usualWeekDescriptionKey({ withDepartments, withShiftNeeds }: UsualWeekContents) {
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
          {t(usualWeekDescriptionKey({ withDepartments: departments.length > 1, withShiftNeeds: hasShiftNeeds }))}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {shown && departments.length > 1 ? (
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
