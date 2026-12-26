import type { UnavailableEveryWeek } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemTitle } from '@/components/item-title/item-title';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { useRemoveUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';

type UnavailableEveryWeekRowProps = {
  venueId: string;
  entry: UnavailableEveryWeek;
  removeRef: Ref<HTMLButtonElement>;
  onRemoved: () => void;
};

export function UnavailableEveryWeekRow({ venueId, entry, removeRef, onRemoved }: UnavailableEveryWeekRowProps) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const remove = useRemoveUnavailableEveryWeek(venueId, entry, { onSuccess: onRemoved });
  const summary = summaryOf(entry);

  return (
    <Item role="listitem" variant="outline" size="sm">
      <ItemContent layout="shrinking">
        <ItemTitle showsAll>{summary}</ItemTitle>
      </ItemContent>
      <ItemActions>
        <Button
          ref={removeRef}
          variant="ghost"
          size="sm"
          className="aria-disabled:opacity-50"
          aria-label={t('unavailableEveryWeek.removeLabel', { summary })}
          aria-disabled={remove.isPending}
          onClick={remove.isPending ? undefined : () => remove.mutate()}
        >
          {t('unavailableEveryWeek.remove')}
        </Button>
      </ItemActions>
    </Item>
  );
}
