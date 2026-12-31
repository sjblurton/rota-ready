import type { StaffLinkPage } from '@rota-ready/shared';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';

type WeekNotBeforeArguments = { week: string | undefined; thisWeekStart: string };

export function weekNotBefore({ week, thisWeekStart }: WeekNotBeforeArguments) {
  return week && week > thisWeekStart ? week : thisWeekStart;
}

export function shownRotaOf(wholeRota: NonNullable<StaffLinkPage['wholeRota']>, { week, department }: WholeRotaSearch) {
  const { departmentId, departmentName, departments, weekStart: thisWeekStart } = wholeRota;
  const chosen = departments.find(({ id }) => id === department) ?? { id: departmentId, name: departmentName };
  return {
    departmentId: chosen.id,
    departmentName: chosen.name,
    weekStart: weekNotBefore({ week, thisWeekStart }),
  };
}
