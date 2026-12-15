import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { operatorVenuesQuery } from '@/features/operator/queries/venue-queries/venue-queries';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { VenueRow } from './venue-row/venue-row';

const columns = ['name', 'plan', 'lastActive', 'events'] as const;

interface VenuesSectionProps {
  chosenVenueId: string | null;
  onChoose: (venueId: string | null) => void;
}

export function VenuesSection({ chosenVenueId, onChoose }: VenuesSectionProps) {
  const { t } = useTranslation();
  const { data: venues } = useSuspenseQuery(operatorVenuesQuery);

  if (venues.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('operator.venues.empty')}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column}>{t(`operator.venues.columns.${column}`)}</TableHead>
          ))}
          <TableHead>
            <span className="sr-only">{t('operator.venues.columns.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {venues.map((venue) => (
          <VenueRow key={venue.id} venue={venue} chosen={venue.id === chosenVenueId} onChoose={onChoose} />
        ))}
      </TableBody>
    </Table>
  );
}
