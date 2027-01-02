import type { Comparison, DepartmentDaysWorked } from '@rota-ready/shared';

export function weekendsOf({ weeks, staff }: Comparison): DepartmentDaysWorked['weekends'] {
  const [person] = staff;
  return weeks
    .flatMap((week, index) => {
      const days = person?.weekends[index];
      return days ? [{ ...week, ...days }] : [];
    })
    .toReversed();
}
