import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { usageQuery } from '@/features/operator/queries/usage-queries/usage-queries';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';

export function UsageSection({ venueId }: { venueId: string | null }) {
  const { t } = useTranslation();
  const { data: usage } = useSuspenseQuery(usageQuery(venueId));

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t('operator.usage.venueCount', { count: usage.venueCount })}</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('operator.usage.columns.event')}</TableHead>
            <TableHead>{t('operator.usage.columns.last7Days')}</TableHead>
            <TableHead>{t('operator.usage.columns.last30Days')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usage.events.map((event) => (
            <TableRow key={event.name}>
              <TableCell>{t(`operator.usage.events.${event.name}`)}</TableCell>
              <TableCell>{event.last7Days}</TableCell>
              <TableCell>{event.last30Days}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {usage.screens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('operator.usage.noScreens')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('operator.usage.columns.screen')}</TableHead>
              <TableHead>{t('operator.usage.columns.last7Days')}</TableHead>
              <TableHead>{t('operator.usage.columns.last30Days')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usage.screens.map((screen) => (
              <TableRow key={screen.screen}>
                <TableCell className="font-mono text-xs">{screen.screen}</TableCell>
                <TableCell>{screen.last7Days}</TableCell>
                <TableCell>{screen.last30Days}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
