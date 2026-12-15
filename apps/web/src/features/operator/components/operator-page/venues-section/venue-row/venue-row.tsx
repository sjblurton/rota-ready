import type { OperatorVenue } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { seenAt } from '@/features/operator/components/operator-page/seen-at/seen-at';
import { Button } from '@/shadcn/components/ui/button';
import { TableCell, TableRow } from '@/shadcn/components/ui/table';

interface VenueRowProps {
  venue: OperatorVenue;
  chosen: boolean;
  onChoose: (venueId: string | null) => void;
}

export function VenueRow({ venue, chosen, onChoose }: VenueRowProps) {
  const { t } = useTranslation();

  return (
    <TableRow data-state={chosen ? 'selected' : undefined}>
      <TableCell className="font-medium">{venue.name}</TableCell>
      <TableCell>{t(`operator.venues.plans.${venue.plan}`)}</TableCell>
      <TableCell>{venue.lastActiveAt ? seenAt(venue.lastActiveAt) : t('operator.venues.neverActive')}</TableCell>
      <TableCell>{venue.eventsLast30Days}</TableCell>
      <TableCell>
        <Button
          variant={chosen ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={chosen}
          onClick={() => onChoose(chosen ? null : venue.id)}
        >
          {chosen ? t('operator.venues.showAll') : t('operator.venues.filter')}
          <span className="sr-only"> {venue.name}</span>
        </Button>
      </TableCell>
    </TableRow>
  );
}
