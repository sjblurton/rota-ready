import { addDays, formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { ItemGroup } from '@/shadcn/components/ui/item';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDayPeople } from '../use-day-people/use-day-people';
import { AddShiftFormDialog } from '../../add-shift-form-dialog/add-shift-form-dialog';
import { EditShiftDialog } from '../../edit-shift-dialog/edit-shift-dialog';
import { useDaySheetDialogs, workingHeadingId } from './use-day-sheet-dialogs';
import { NotWorkingRow } from './not-working-row/not-working-row';
import { WorkingRow } from './working-row/working-row';

interface DaySheetBodyProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  onDateChange: (date: string) => void;
}

export function DaySheetBody({ rotaRef, today, date, onDateChange }: DaySheetBodyProps) {
  const { t } = useTranslation();
  const { working, notWorking, hasPreviousDay, hasNextDay } = useDayPeople({ rotaRef, today, date });
  const dialogs = useDaySheetDialogs({ rotaRef, date });
  const previous = addDays(date, -1);
  const next = addDays(date, 1);

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={workingHeadingId} className="flex flex-col gap-1">
        <h3 id={workingHeadingId} tabIndex={-1} className="font-semibold outline-none">
          {t('rota.daySheet.workingHeading')}
        </h3>
        {working.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.daySheet.nobodyWorking')}</p>}
        {working.length > 0 && (
          <ItemGroup aria-label={t('rota.daySheet.workingList')}>
            {working.map((each) => (
              <WorkingRow
                key={each.shiftInCell.shift.id}
                working={each}
                date={date}
                onEdit={() => dialogs.startEditing(each.shiftInCell)}
              />
            ))}
          </ItemGroup>
        )}
      </section>
      <section aria-labelledby="day-sheet-not-working" className="flex flex-col gap-1">
        <h3 id="day-sheet-not-working" className="font-semibold">
          {t('rota.daySheet.notWorking')}
        </h3>
        {notWorking.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('rota.daySheet.everyoneWorking')}</p>
        )}
        {notWorking.length > 0 && (
          <ItemGroup aria-label={t('rota.daySheet.notWorkingList')}>
            {notWorking.map((person) => (
              <NotWorkingRow
                key={person.staffMember.id}
                person={person}
                date={date}
                onAdd={() => dialogs.startAdding(person.staffMember.id)}
              />
            ))}
          </ItemGroup>
        )}
      </section>
      <DialogFooter className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-2">
        {hasPreviousDay ? (
          <Button type="button" variant="outline" onClick={() => onDateChange(previous)}>
            <span className="sr-only">{t('rota.daySheet.previousDay')}</span>
            {formatLocalDate(previous)}
          </Button>
        ) : (
          <span />
        )}
        {hasNextDay && (
          <Button type="button" variant="outline" className="col-start-2" onClick={() => onDateChange(next)}>
            <span className="sr-only">{t('rota.daySheet.nextDay')}</span>
            {formatLocalDate(next)}
          </Button>
        )}
      </DialogFooter>
      {dialogs.addingStaffMember && (
        <AddShiftFormDialog
          rotaRef={rotaRef}
          staffMember={dialogs.addingStaffMember}
          day={date}
          open={dialogs.isAddOpen}
          onOpenChange={dialogs.changeAddOpen}
          onCloseAutoFocus={dialogs.focusAfterAdd}
        />
      )}
      {dialogs.edited && (
        <EditShiftDialog
          key={dialogs.edited.opening}
          rotaRef={rotaRef}
          shift={dialogs.edited.shift}
          times={dialogs.edited.times}
          layout="day"
          isOpen={dialogs.isEditOpen}
          onOpenChange={dialogs.changeEditOpen}
          onCloseAutoFocus={dialogs.focusAfterEdit}
        />
      )}
    </div>
  );
}
