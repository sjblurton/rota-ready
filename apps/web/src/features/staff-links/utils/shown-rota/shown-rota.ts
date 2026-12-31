import type { StaffLinkPage } from '@rota-ready/shared';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';

export function shownRotaOf(wholeRota: NonNullable<StaffLinkPage['wholeRota']>, { week, department }: WholeRotaSearch) {
  const { departmentId, departmentName, departments, weekStart: thisWeekStart } = wholeRota;
  const chosen = departments.find(({ id }) => id === department) ?? { id: departmentId, name: departmentName };
  return {
    departmentId: chosen.id,
    departmentName: chosen.name,
    weekStart: week && week > thisWeekStart ? week : thisWeekStart,
  };
}
