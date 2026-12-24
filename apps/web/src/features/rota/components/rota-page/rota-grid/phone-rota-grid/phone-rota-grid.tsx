import type { ReactNode } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import { AddAnotherShiftDialog } from '../add-another-shift-dialog/add-another-shift-dialog';
import { useAddAnotherShift } from '../use-add-another-shift/use-add-another-shift';
import { PhoneRemoveFromRotaButton } from './phone-remove-from-rota-button/phone-remove-from-rota-button';
import { canRemoveFromRota } from '../can-remove-from-rota/can-remove-from-rota';
import { unavailableDayCellClassName } from '../unavailable-on-rota/unavailable-on-rota';
import { useRotaGridData } from '../use-rota-grid-data/use-rota-grid-data';
import { PhoneDayHeadLabel } from '@/features/rota/components/phone-day-head-label/phone-day-head-label';
import { DayHeadButton } from '../day-head-button/day-head-button';
import { DaySheetTrigger } from '../day-sheet-trigger/day-sheet-trigger';
import { PhoneDayCell } from './phone-day-cell/phone-day-cell';
import { PhoneHours } from './phone-hours/phone-hours';
import { StaffMemberPanel } from '../staff-member-panel/staff-member-panel';
import { PhoneStaffBadges } from './phone-staff-badges/phone-staff-badges';

interface PhoneRotaGridProps {
  rotaRef: RotaRef;
  today: string;
  notice?: ReactNode;
}

export function PhoneRotaGrid({ rotaRef, today, notice }: PhoneRotaGridProps) {
  const { another, addAnotherAfter, closeAnother } = useAddAnotherShift(rotaRef);
  const data = useRotaGridData({ rotaRef, today });
  const { days, rows, removedFromRota, weekEnded, shifts } = data;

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
        notice={notice}
        renderDayHead={(day) => (
          <DaySheetTrigger date={day.date}>
            <DayHeadButton>
              <PhoneDayHeadLabel day={day} />
            </DayHeadButton>
          </DaySheetTrigger>
        )}
      />
      <AddAnotherShiftDialog rotaRef={rotaRef} target={another} onClose={closeAnother} />
    </>
  );
}
