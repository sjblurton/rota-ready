import { formatLocalDate, localDateOf } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ComputerShiftButton } from '../../../computer-shift-button/computer-shift-button';
import { PhoneShiftCard } from '../../../phone-shift-card/phone-shift-card';
import { AddAnotherShiftDialog } from '../../../add-another-shift-dialog/add-another-shift-dialog';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';
import { useWeekShifts } from './use-week-shifts';

type WeekShiftsProps = {
  rotaRef: RotaRef;
  staffMemberId: string;
};

export function WeekShifts({ rotaRef, staffMemberId }: WeekShiftsProps) {
  const { t } = useTranslation();
  const { isPhone, theirs, timeZone, times, another, addAnother, closeAnother, returnFocus, shiftRef, headingRef } =
    useWeekShifts({ rotaRef, staffMemberId });
  return (
    <section className="flex flex-col gap-2">
      <h3 ref={headingRef} tabIndex={-1} className="font-semibold">
        {t('rota.staffPanel.thisWeek.heading')}
      </h3>
      {theirs.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.staffPanel.thisWeek.none')}</p>}
      {theirs.length > 0 && (
        <ul className="flex flex-col divide-y">
          {theirs.map((shift) => (
            <li key={shift.id} className="flex items-center justify-between gap-3 py-2">
              <span className="font-medium">{formatLocalDate(localDateOf(new Date(shift.startsAt), timeZone))}</span>
              <span className="[&>button]:min-h-11 [&>button]:px-3">
                <EditShiftDialog rotaRef={rotaRef} shift={shift} times={times(shift)} onAddAnother={addAnother}>
                  {isPhone ? (
                    <PhoneShiftCard ref={shiftRef(shift.id)} rotaRef={rotaRef} shift={shift} times={times(shift)} />
                  ) : (
                    <ComputerShiftButton
                      ref={shiftRef(shift.id)}
                      rotaRef={rotaRef}
                      shift={shift}
                      times={times(shift)}
                    />
                  )}
                </EditShiftDialog>
              </span>
            </li>
          ))}
        </ul>
      )}
      <AddAnotherShiftDialog rotaRef={rotaRef} target={another} onClose={closeAnother} onCloseAutoFocus={returnFocus} />
    </section>
  );
}
