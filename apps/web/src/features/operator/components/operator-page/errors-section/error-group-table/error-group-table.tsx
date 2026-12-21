import type { ErrorGroup } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { ErrorGroupRow } from '../error-group-row/error-group-row';

const columns = ['message', 'screen', 'count', 'firstSeen', 'lastSeen', 'source'] as const;

export function ErrorGroupTable({ groups }: { groups: readonly ErrorGroup[] }) {
  const { t } = useTranslation();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column}>{t(`operator.errors.columns.${column}`)}</TableHead>
          ))}
          <TableHead>
            <span className="sr-only">{t('operator.errors.columns.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => (
          <ErrorGroupRow key={group.id} group={group} />
        ))}
      </TableBody>
    </Table>
  );
}
