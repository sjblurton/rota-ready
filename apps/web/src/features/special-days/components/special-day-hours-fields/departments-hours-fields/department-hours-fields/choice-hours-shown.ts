import { departmentFormHours } from '@rota-ready/shared';
import type { DepartmentHoursChoice } from './use-hours-of-each-choice';

export type ChoiceStyle = 'option' | 'summary';

export interface ChoiceHoursShown {
  onlyHours: boolean;
  hours: string;
}

export function choiceHoursShown(
  choice: DepartmentHoursChoice,
  style: ChoiceStyle,
  hoursOfEachChoice: Record<DepartmentHoursChoice, string>,
): ChoiceHoursShown {
  const hours = hoursOfEachChoice[choice];
  const onlyHours = style === 'summary' && choice === departmentFormHours.open && hours !== '';
  return { onlyHours, hours };
}
