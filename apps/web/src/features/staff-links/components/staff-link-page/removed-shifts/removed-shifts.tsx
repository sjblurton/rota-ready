import { formatDate } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { Item } from '@/components/item/item';
import { ItemFooter } from '@/components/item-footer/item-footer';
import { ItemGroup } from '@/components/item-group/item-group';
import { ItemHeader } from '@/components/item-header/item-header';
import { ItemTitle } from '@/components/item-title/item-title';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

export function RemovedShifts({ token }: { token: string }) {
  const { t } = useTranslation();
  const {
    data: { removedShifts, timeZone },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const shiftTimes = useShiftTimesFormat(timeZone);

  if (removedShifts.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{t('staffLink.page.removedShifts')}</h2>
      <p className="text-sm text-muted-foreground">{t('staffLink.page.removedDescription')}</p>
      <ItemGroup aria-label={t('staffLink.page.removedShifts')} layout="cards">
        {removedShifts.map((shift) => (
          <Item key={shift.id} role="listitem" variant="outline" size="sm">
            <ItemHeader isStruckThrough>
              <ItemTitle showsAll>{formatDate(new Date(shift.startsAt), { timeZone })}</ItemTitle>
              <span className="text-sm tabular-nums">{shiftTimes.times(shift)}</span>
            </ItemHeader>
            <ItemFooter>
              <Badge variant="secondary">{t('staffLink.page.removed')}</Badge>
            </ItemFooter>
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}
