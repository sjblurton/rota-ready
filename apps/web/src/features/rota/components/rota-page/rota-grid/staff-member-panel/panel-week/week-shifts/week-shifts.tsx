import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { SheetHeadingContext } from '../../../sheet-heading/sheet-heading';
import { AddAnotherShiftDialog } from '../../../add-another-shift-dialog/add-another-shift-dialog';
import { OtherDepartmentHours } from './other-department-hours/other-department-hours';
import { WeekShiftLine } from './week-shift-line/week-shift-line';
import { useWeekShifts } from './use-week-shifts';

type WeekShiftsProps = {
  rotaRef: RotaRef;
  staffMemberId: string;
};

export function WeekShifts({ rotaRef, staffMemberId }: WeekShiftsProps) {
  const { t } = useTranslation();
  const { theirs, times, another, addAnother, closeAnother, returnFocus, shiftRef, headingRef } = useWeekShifts({
    rotaRef,
    staffMemberId,
  });
  return (
    <section className="flex flex-col gap-2">
      <h3 ref={headingRef} tabIndex={-1} className="font-semibold">
        {t('rota.staffPanel.thisWeek.heading')}
      </h3>
      {theirs.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.staffPanel.thisWeek.none')}</p>}
      {theirs.length > 0 && (
        <ItemGroup layout="ruled" aria-label={t('rota.staffPanel.thisWeek.heading')}>
          <SheetHeadingContext value={headingRef}>
            {theirs.map((shift) => (
              <WeekShiftLine
                key={shift.id}
                rotaRef={rotaRef}
                shift={shift}
                times={times(shift)}
                editRef={shiftRef(shift.id)}
                onAddAnother={addAnother}
              />
            ))}
          </SheetHeadingContext>
        </ItemGroup>
      )}
      <OtherDepartmentHours rotaRef={rotaRef} staffMemberId={staffMemberId} />
      <AddAnotherShiftDialog rotaRef={rotaRef} target={another} onClose={closeAnother} onCloseAutoFocus={returnFocus} />
    </section>
  );
}
