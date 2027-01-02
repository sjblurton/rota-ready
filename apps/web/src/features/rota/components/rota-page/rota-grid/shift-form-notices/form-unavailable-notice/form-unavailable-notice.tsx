import { useFormContext, useWatch } from 'react-hook-form';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useUnavailableClashesOfShift } from '@/features/rota/components/rota-page/rota-grid/use-unavailable-clashes-of-shift/use-unavailable-clashes-of-shift';
import { UnavailableDayNotice } from './unavailable-day-notice/unavailable-day-notice';
import { useUnavailableOnRota } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type FormUnavailableNoticeProps = { rotaRef: RotaRef; closeOfShiftDepartment: CloseOfShiftDepartment };

type FormTimes = {
  staffMemberId: string;
  date: string;
  startTime: string;
  endTime: string;
  untilClose: boolean | undefined;
  roleId: string;
};

export function FormUnavailableNotice({ rotaRef, closeOfShiftDepartment }: FormUnavailableNoticeProps) {
  const { control } = useFormContext<FormTimes>();
  const [staffMemberId, date, startTime, endTime, untilClose, roleId] = useWatch({
    control,
    name: ['staffMemberId', 'date', 'startTime', 'endTime', 'untilClose', 'roleId'],
  });
  const { knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const unavailableOn = useUnavailableOnRota(rotaRef);
  const clashes = useUnavailableClashesOfShift({
    rotaRef,
    staffMemberId,
    times: { date, startTime, endTime, untilClose },
    departmentClose: closeOfShiftDepartment({ staffMemberId, roleId: roleId || null }),
  });
  const unavailable = unavailableOn({ staffMemberId, localDate: date });
  const name = staffMembers.find(({ id }) => id === staffMemberId)?.name;
  if (!unavailable || !name) {
    return null;
  }
  return (
    <UnavailableDayNotice
      venueId={rotaRef.venueId}
      name={name}
      unavailable={unavailable}
      clashShown={clashes.some((clash) => clash.date === date)}
    />
  );
}
