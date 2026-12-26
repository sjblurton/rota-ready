import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { FormUnavailableNotice } from './form-unavailable-notice/form-unavailable-notice';
import { ShiftNotices } from './shift-notices/shift-notices';
import { TakenTimesNote } from './taken-times-note/taken-times-note';

type ShiftFormNoticesProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  ignoredShiftId?: string;
};

export function ShiftFormNotices({ rotaRef, closeOfShiftDepartment, ignoredShiftId }: ShiftFormNoticesProps) {
  return (
    <>
      <FormUnavailableNotice rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
      <ShiftNotices rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
      <TakenTimesNote rotaRef={rotaRef} ignoredShiftId={ignoredShiftId} />
    </>
  );
}
