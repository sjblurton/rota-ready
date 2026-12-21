import { formatLocalDate } from '@rota-ready/shared';
import { CalendarX, Clock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import { cn } from '@/shadcn/lib/utils';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftFormDialog } from '../../../add-shift-form-dialog/add-shift-form-dialog';
import { useUnavailableDayLabel } from '../../../unavailable-day-label/unavailable-day-label';
import type { DayPerson } from '../../day-people/day-people';
import { DayHours } from '../day-hours/day-hours';

interface NotWorkingRowProps {
  rotaRef: RotaRef;
  person: DayPerson;
  date: string;
}

export function NotWorkingRow({ rotaRef, person: { staffMember, unavailable, hours }, date }: NotWorkingRowProps) {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const unavailableLabel = useUnavailableDayLabel();
  const UnavailableIcon = unavailable?.allDay ? CalendarX : Clock;
  return (
    <Item role="listitem" size="sm" className="px-0">
      <ItemContent>
        <ItemTitle>{staffMember.name}</ItemTitle>
        <ItemDescription className="flex flex-col">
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
        <AddShiftFormDialog
          rotaRef={rotaRef}
          staffMember={staffMember}
          day={date}
          open={isAdding}
          onOpenChange={setIsAdding}
          trigger={
            <Button
              variant="outline"
              aria-label={t('rota.addShift.label', { name: staffMember.name, day: formatLocalDate(date) })}
            >
              {t('rota.daySheet.add')}
            </Button>
          }
        />
      </ItemActions>
    </Item>
  );
}
