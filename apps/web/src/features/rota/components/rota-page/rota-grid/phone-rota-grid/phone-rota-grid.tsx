import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { canRemoveFromRota } from '../can-remove-from-rota/can-remove-from-rota';
import { useRotaGridData } from '../use-rota-grid-data/use-rota-grid-data';
import { PhoneAddAnotherDialog, type AnotherShiftTarget } from './phone-add-another-dialog/phone-add-another-dialog';
import { PhoneDayCell } from './phone-day-cell/phone-day-cell';
import { PhoneDayHead } from './phone-day-head/phone-day-head';
import { PhoneStaffHeading } from './phone-staff-heading/phone-staff-heading';

interface PhoneRotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function PhoneRotaGrid({ rotaRef, today }: PhoneRotaGridProps) {
  const { t } = useTranslation();
  const [anotherOpened, setAnotherOpened] = useState<{ target: AnotherShiftTarget; rotaKey: string } | null>(null);
  const rotaKey = `${rotaRef.departmentId}-${rotaRef.weekStart}`;
  if (anotherOpened && anotherOpened.rotaKey !== rotaKey) {
    setAnotherOpened(null);
  }
  const another = anotherOpened?.target ?? null;
  const data = useRotaGridData({ rotaRef, today });
  const { days, rows, removedFromRota, weekEnded, shifts } = data;

  function addAnotherAfter(saved: Shift) {
    setAnotherOpened({
      rotaKey,
      target: {
        staffMemberId: saved.staffMemberId,
        day: shiftFormValues({ shift: saved, timeZone: data.timeZone }).date,
      },
    });
  }

  return (
    <>
      <table aria-label={t('rota.title')} className="w-full table-fixed border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr>
            {days.map((day) => (
              <PhoneDayHead key={day.date} day={day} />
            ))}
          </tr>
        </thead>
        {rows.map((staffMember) => (
          <tbody key={staffMember.id}>
            <tr>
              <PhoneStaffHeading
                rotaRef={rotaRef}
                staffMember={staffMember}
                hours={data.hours.find(({ staffMemberId }) => staffMemberId === staffMember.id)}
                restWarnings={data.restWarnings}
                removed={removedFromRota.has(staffMember.id)}
                canRemove={canRemoveFromRota(staffMember, { removedFromRota, weekEnded, shifts })}
              />
            </tr>
            <tr>
              {days.map((day) => (
                <PhoneDayCell
                  key={day.date}
                  rotaRef={rotaRef}
                  staffMember={staffMember}
                  day={day}
                  shifts={data.shiftsIn({ staffMemberId: staffMember.id, day: day.date })}
                  removedShifts={data.removedShiftsIn({ staffMemberId: staffMember.id, day: day.date })}
                  unavailable={data.unavailableOn({ staffMemberId: staffMember.id, localDate: day.date })}
                  canAdd={!removedFromRota.has(staffMember.id)}
                  onAddAnother={addAnotherAfter}
                />
              ))}
            </tr>
          </tbody>
        ))}
      </table>
      <PhoneAddAnotherDialog rotaRef={rotaRef} target={another} onClose={() => setAnotherOpened(null)} />
    </>
  );
}
