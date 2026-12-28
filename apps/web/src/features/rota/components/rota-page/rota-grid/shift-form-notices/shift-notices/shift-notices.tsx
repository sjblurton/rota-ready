import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { WarningNotices } from '@/features/rota/components/rota-page/rota-grid/warning-notices/warning-notices';
import { useShiftNotices } from './use-shift-notices';

type ShiftNoticesProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

export function ShiftNotices({ rotaRef, closeOfShiftDepartment }: ShiftNoticesProps) {
  const notices = useShiftNotices(rotaRef, closeOfShiftDepartment);

  return <WarningNotices notices={notices} />;
}
