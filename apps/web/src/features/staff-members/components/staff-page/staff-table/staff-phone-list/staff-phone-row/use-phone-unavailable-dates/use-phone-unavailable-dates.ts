import { useUnavailableLines } from '@/features/unavailable-dates/hooks/use-unavailable-lines/use-unavailable-lines';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function usePhoneUnavailableDates(staffMember: StaffMemberRef): string | null {
  const lines = useUnavailableLines(staffMember);
  const datesFirst = lines.toSorted((a, b) => Number(a.isEveryWeek) - Number(b.isEveryWeek));

  if (datesFirst.length === 0) {
    return null;
  }
  return datesFirst.map(({ short }) => short).join(', ');
}
