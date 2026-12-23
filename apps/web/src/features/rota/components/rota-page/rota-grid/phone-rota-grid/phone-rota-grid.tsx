import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import { PhoneRemoveFromRotaButton } from './phone-remove-from-rota-button/phone-remove-from-rota-button';
import { canRemoveFromRota } from '../can-remove-from-rota/can-remove-from-rota';
import { unavailableDayCellClassName } from '../unavailable-on-rota/unavailable-on-rota';
import { useRotaGridData } from '../use-rota-grid-data/use-rota-grid-data';
import { PhoneDayHeadLabel } from '@/features/rota/components/phone-day-head-label/phone-day-head-label';
import { DayHeadButton } from '../day-head-button/day-head-button';
import { DaySheetTrigger } from '../day-sheet-trigger/day-sheet-trigger';
import { PhoneAddAnotherDialog, type AnotherShiftTarget } from './phone-add-another-dialog/phone-add-another-dialog';
import { PhoneDayCell } from './phone-day-cell/phone-day-cell';
import { PhoneHours } from './phone-hours/phone-hours';
import { StaffMemberPanel } from '../staff-member-panel/staff-member-panel';
import { PhoneStaffBadges } from './phone-staff-badges/phone-staff-badges';

interface PhoneRotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function PhoneRotaGrid({ rotaRef, today }: PhoneRotaGridProps) {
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

  const gridRows = rows.map((staffMember): PhoneGridRow => {
    const isRemoved = removedFromRota.has(staffMember.id);
    const canRemove = canRemoveFromRota(staffMember, { removedFromRota, weekEnded, shifts });
    return {
      staffMember,
      opener: (details) => (
        <StaffMemberPanel
          rotaRef={rotaRef}
          staffMember={staffMember}
          isRemoved={isRemoved}
          canRemove={canRemove}
          details={details}
          onAddAnother={addAnotherAfter}
        />
      ),
      action: canRemove && <PhoneRemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} />,
      isRemoved,
      hours: <PhoneHours hours={data.hours.find(({ staffMemberId }) => staffMemberId === staffMember.id)} />,
      badges: (
        <PhoneStaffBadges staffMemberId={staffMember.id} restWarnings={data.restWarnings} isRemoved={isRemoved} />
      ),
      cell: (day) => {
        const shiftsOfDay = data.shiftsIn({ staffMemberId: staffMember.id, day: day.date });
        const unavailable = data.unavailableOn({ staffMemberId: staffMember.id, localDate: day.date });
        return {
          unavailableTint: unavailableDayCellClassName(shiftsOfDay.length === 0 ? unavailable : null),
          content: (
            <PhoneDayCell
              rotaRef={rotaRef}
              staffMember={staffMember}
              day={day}
              shifts={shiftsOfDay}
              removedShifts={data.removedShiftsIn({ staffMemberId: staffMember.id, day: day.date })}
              unavailable={unavailable}
              canAdd={!isRemoved}
              onAddAnother={addAnotherAfter}
            />
          ),
        };
      },
    };
  });

  return (
    <>
      <PhoneGridTable
        days={days}
        rows={gridRows}
        renderDayHead={(day) => (
          <DaySheetTrigger date={day.date}>
            <DayHeadButton>
              <PhoneDayHeadLabel day={day} />
            </DayHeadButton>
          </DaySheetTrigger>
        )}
      />
      <PhoneAddAnotherDialog rotaRef={rotaRef} target={another} onClose={() => setAnotherOpened(null)} />
    </>
  );
}
