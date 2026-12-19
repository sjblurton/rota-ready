import type { DayShiftNeed, ShiftNeedFieldValues } from '@rota-ready/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AccordionTrigger } from '@/shadcn/components/ui/accordion';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import type {
  FormWithShiftNeeds,
  ShiftNeedName,
} from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useShiftNeedText } from '@/features/shift-needs/hooks/shift-need-text/shift-need-text';

function dayShiftNeedOf({
  roleId,
  startTime,
  fromOpening,
  endTime,
  untilClose,
  headcount,
}: ShiftNeedFieldValues): DayShiftNeed {
  return {
    roleId,
    startTime: fromOpening ? null : startTime,
    endTime: untilClose ? null : endTime,
    headcount: Number(headcount),
  };
}

type ShiftNeedSummaryProps = {
  department: DepartmentRef;
  name: ShiftNeedName;
  number: number;
};

export function ShiftNeedSummary({ department, name, number }: ShiftNeedSummaryProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<FormWithShiftNeeds>();
  const shiftNeed = dayShiftNeedOf(useWatch({ control, name }));
  const { roleName, times, headcount } = useShiftNeedText(department, shiftNeed);

  return (
    <AccordionTrigger
      aria-label={t('shiftNeeds.day.summaryLabel', { number, role: roleName, times, count: shiftNeed.headcount })}
      className="items-center py-2 font-normal hover:no-underline"
    >
      <span className="flex flex-1 flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{roleName}</span>
        <span className="text-muted-foreground">{times}</span>
        <span className="text-muted-foreground">{headcount}</span>
      </span>
    </AccordionTrigger>
  );
}
