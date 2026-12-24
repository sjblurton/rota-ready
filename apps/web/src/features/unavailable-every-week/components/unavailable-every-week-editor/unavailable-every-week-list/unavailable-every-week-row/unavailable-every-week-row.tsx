import type { UnavailableEveryWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemTitle } from '@/components/item-title/item-title';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { useRemoveUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';

type UnavailableEveryWeekRowProps = { venueId: string; entry: UnavailableEveryWeek };

export function UnavailableEveryWeekRow({ venueId, entry }: UnavailableEveryWeekRowProps) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const remove = useRemoveUnavailableEveryWeek(venueId, entry);
  const summary = summaryOf(entry);

  return (
    <Item role="listitem" variant="outline" size="sm">
      <ItemContent layout="shrinking">
        <ItemTitle showsAll>{summary}</ItemTitle>
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('unavailableEveryWeek.removeLabel', { summary })}
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {t('unavailableEveryWeek.remove')}
        </Button>
      </ItemActions>
    </Item>
  );
}
