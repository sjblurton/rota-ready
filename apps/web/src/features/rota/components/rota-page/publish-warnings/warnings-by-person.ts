import type { WarningLine } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

export function warningsByPerson(lines: WarningLine[]) {
  const staffMemberIds = [...new Set(lines.map(({ staffMemberId }) => staffMemberId))];
  return staffMemberIds
    .map((staffMemberId) => {
      const theirs = lines.filter((line) => line.staffMemberId === staffMemberId);
      return {
        staffMemberId,
        staffMemberName: theirs[0]?.staffMemberName ?? '',
        staffMemberRow: theirs[0]?.staffMemberRow ?? 0,
        lines: theirs,
      };
    })
    .toSorted((a, b) => a.staffMemberRow - b.staffMemberRow);
}
