import type { UnavailableDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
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
    <Item role="listitem" variant="outline" size="sm" className="justify-between">
      <ItemContent className="min-w-0 flex-row flex-wrap items-baseline gap-x-2">
        <ItemTitle className="line-clamp-none">{dates}</ItemTitle>
        {unavailableDate.note && (
          <ItemDescription className="line-clamp-none break-words">{unavailableDate.note}</ItemDescription>
        )}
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
