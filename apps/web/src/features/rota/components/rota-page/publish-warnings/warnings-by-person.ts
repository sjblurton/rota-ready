import type { WarningLine } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

export function warningsByPerson(lines: WarningLine[]) {
  return [...Map.groupBy(lines, ({ staffMemberId }) => staffMemberId)]
    .map(([staffMemberId, theirs]) => ({
      staffMemberId,
      staffMemberName: theirs[0]?.staffMemberName ?? '',
      staffMemberRow: theirs[0]?.staffMemberRow ?? 0,
      lines: theirs,
    }))
    .toSorted((a, b) => a.staffMemberRow - b.staffMemberRow);
}
