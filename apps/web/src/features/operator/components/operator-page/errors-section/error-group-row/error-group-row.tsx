import type { ErrorGroup } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { seenAt } from '@/features/operator/components/operator-page/seen-at/seen-at';
import { TableCell, TableRow } from '@/shadcn/components/ui/table';
import { ErrorGroupDialog } from './error-group-dialog/error-group-dialog';

export function ErrorGroupRow({ group }: { group: ErrorGroup }) {
  const { t } = useTranslation();

  return (
    <TableRow>
      <TableCell className="max-w-sm font-medium break-words whitespace-normal">{group.message}</TableCell>
      <TableCell className="font-mono text-xs">{group.screen}</TableCell>
      <TableCell>{group.count}</TableCell>
      <TableCell>{seenAt(group.firstSeenAt)}</TableCell>
      <TableCell>{seenAt(group.lastSeenAt)}</TableCell>
      <TableCell>{t(`operator.errors.sources.${group.source}`)}</TableCell>
      <TableCell>
        <ErrorGroupDialog group={group} />
      </TableCell>
    </TableRow>
  );
}
