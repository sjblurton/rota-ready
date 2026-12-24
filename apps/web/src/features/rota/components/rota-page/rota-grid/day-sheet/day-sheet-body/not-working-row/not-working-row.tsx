import { formatLocalDate } from '@rota-ready/shared';
import { CalendarX, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { dayAddButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import { cn } from '@/shadcn/lib/utils';
import { useUnavailableDayLabel } from '../../../unavailable-day-label/unavailable-day-label';
import type { DayPerson } from '../../day-people/day-people';
import { DayHours } from '../day-hours/day-hours';
import { useFocusHeadingWhenRowLeaves } from '../use-focus-heading-when-row-leaves/use-focus-heading-when-row-leaves';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';

interface NotWorkingRowProps {
  person: DayPerson;
  date: string;
  onAdd: () => void;
}

export function NotWorkingRow({ person: { staffMember, unavailable, hours }, date, onAdd }: NotWorkingRowProps) {
  const { t } = useTranslation();
  const focusTargets = useRotaFocusTargets();
  const focusHeadingWhenRowLeaves = useFocusHeadingWhenRowLeaves();
  const unavailableLabel = useUnavailableDayLabel();
  const UnavailableIcon = unavailable?.allDay ? CalendarX : Clock;
  return (
    <Item ref={focusHeadingWhenRowLeaves} role="listitem" size="sm" layout="flush">
      <ItemContent>
        <ItemTitle>{staffMember.name}</ItemTitle>
        <ItemDescription look="stacked">
          <span>{staffMember.usualRole.name}</span>
          <DayHours hours={hours} />
        </ItemDescription>
        {unavailable && (
          <p
            className={cn(
              'flex w-fit items-center gap-1 rounded-sm border px-1 text-xs font-semibold',
              unavailable.allDay
                ? 'border-unavailable-border bg-unavailable text-unavailable-foreground'
                : 'border-unavailable-part-border bg-unavailable text-unavailable-part-foreground',
            )}
          >
            <UnavailableIcon aria-hidden="true" className="size-3.5 shrink-0" />
            {unavailableLabel(unavailable)}
          </p>
        )}
      </ItemContent>
      <ItemActions>
        <Button
          type="button"
          variant="outline"
          ref={focusTargets.register(dayAddButtonId(staffMember.id))}
          aria-label={t('rota.addShift.label', { name: staffMember.name, day: formatLocalDate(date) })}
          onClick={onAdd}
        >
          {t('rota.daySheet.add')}
        </Button>
      </ItemActions>
    </Item>
  );
}
