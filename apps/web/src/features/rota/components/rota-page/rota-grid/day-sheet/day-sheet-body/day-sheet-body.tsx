import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { DayWorkingSection } from '@/features/rota/components/day-working-section/day-working-section';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDayPeople } from '../use-day-people/use-day-people';
import { AddShiftFormDialog } from '../../add-shift-form-dialog/add-shift-form-dialog';
import { SheetHeadingContext } from '@/features/rota/components/rota-page/rota-grid/sheet-heading/sheet-heading';
import { PanelBody } from '@/features/rota/components/panel-body/panel-body';
import { useDaySheetDialogs } from './use-day-sheet-dialogs';
import { DaySpecialDayButton } from './day-special-day-button/day-special-day-button';
import { NotWorkingRow } from './not-working-row/not-working-row';
import { WorkingRow } from './working-row/working-row';

interface DaySheetBodyProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function DaySheetBody({ rotaRef, today, date, headingRef }: DaySheetBodyProps) {
  const { t } = useTranslation();
  const { working, notWorking, restWarnings } = useDayPeople({ rotaRef, today, date });
  const dialogs = useDaySheetDialogs({ rotaRef, date, headingRef });
  const isManager = useIsManagerOf(rotaRef.venueId);

  return (
    <SheetHeadingContext value={headingRef}>
      <PanelBody>
        {!isManager && <DaySpecialDayButton key={date} rotaRef={rotaRef} today={today} date={date} />}
        <DayWorkingSection headingRef={headingRef} isNobodyWorking={working.length === 0}>
          {working.map((each) => (
            <WorkingRow
              key={each.staffMember.id}
              rotaRef={rotaRef}
              person={each}
              date={date}
              restWarnings={restWarnings}
              onAddAnother={dialogs.startAddingAnother}
            />
          ))}
        </DayWorkingSection>
        <section aria-labelledby="day-sheet-not-working" className="flex flex-col gap-1">
          <h3 id="day-sheet-not-working" className="font-semibold">
            {t('rota.daySheet.notWorking')}
          </h3>
          {notWorking.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('rota.daySheet.everyoneWorking')}</p>
          )}
          {notWorking.length > 0 && (
            <ItemGroup layout="ruled" aria-label={t('rota.daySheet.notWorkingList')}>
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
      </PanelBody>
      {dialogs.addingStaffMember && (
        <AddShiftFormDialog
          rotaRef={rotaRef}
          staffMember={dialogs.addingStaffMember}
          day={dialogs.addingDay}
          open={dialogs.isAddOpen}
          onOpenChange={dialogs.changeAddOpen}
          onCloseAutoFocus={dialogs.focusAfterAdd}
        />
      )}
    </SheetHeadingContext>
  );
}
