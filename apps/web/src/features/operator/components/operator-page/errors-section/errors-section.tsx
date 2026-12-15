import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorGroupsQuery } from '@/features/operator/queries/error-queries/error-queries';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { ErrorGroupRow } from './error-group-row/error-group-row';

const columns = ['message', 'screen', 'count', 'firstSeen', 'lastSeen', 'source'] as const;

export function ErrorsSection({ venueId }: { venueId: string | null }) {
  const { t } = useTranslation();
  const { data: groups } = useSuspenseQuery(errorGroupsQuery(venueId));

  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('operator.errors.empty')}</p>;
  }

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
