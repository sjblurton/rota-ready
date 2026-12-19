import type { Weekday } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { AddShiftNeedDialog } from './add-shift-need-dialog/add-shift-need-dialog';
import { EditShiftNeedDialog } from './edit-shift-need-dialog/edit-shift-need-dialog';
import { useShiftNeedsOn } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

type DayShiftNeedsProps = { department: DepartmentRef; weekday: Weekday };

export function DayShiftNeeds({ department, weekday }: DayShiftNeedsProps) {
  const { t } = useTranslation();
  const id = useId();
  const shiftNeeds = useShiftNeedsOn(department, weekday);

  return (
    <section aria-labelledby={id} className="mt-auto flex flex-col gap-2 border-t pt-2">
      <h4 id={id} className="text-sm font-medium text-foreground">
        {t('shiftNeeds.title')}
      </h4>
      {shiftNeeds.length > 0 && (
        <ul className="flex flex-col gap-1">
          {shiftNeeds.map((shiftNeed) => (
            <li key={shiftNeed.id}>
              <EditShiftNeedDialog department={department} shiftNeed={shiftNeed} />
            </li>
          ))}
        </ul>
      )}
      <AddShiftNeedDialog department={department} weekday={weekday} />
    </section>
  );
}
