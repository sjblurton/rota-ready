import type { UnavailableDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useRemoveUnavailableDate } from '@/features/unavailable-dates/queries/unavailable-date-mutations/unavailable-date-mutations';

type UnavailableDateRowProps = {
  venueId: string;
  unavailableDate: UnavailableDate;
};

export function UnavailableDateRow({ venueId, unavailableDate }: UnavailableDateRowProps) {
  const { t } = useTranslation();
  const { datesOf } = useUnavailableDateText(venueId);
  const remove = useRemoveUnavailableDate(venueId, unavailableDate);
  const dates = datesOf(unavailableDate);

  return (
    <Item role="listitem" variant="outline" size="sm">
      <ItemContent layout="wrapping-line">
        <ItemTitle showsAll>{dates}</ItemTitle>
        {unavailableDate.note && <ItemDescription look="note">{unavailableDate.note}</ItemDescription>}
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('unavailableDates.removeLabel', { dates })}
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {t('unavailableDates.remove')}
        </Button>
      </ItemActions>
    </Item>
  );
}
