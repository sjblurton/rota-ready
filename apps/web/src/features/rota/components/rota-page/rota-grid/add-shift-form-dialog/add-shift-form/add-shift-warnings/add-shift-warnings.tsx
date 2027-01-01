import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useRestSentencesOfForm } from '@/features/rota/components/rota-page/rota-grid/use-rest-sentences-of-form/use-rest-sentences-of-form';
import { useShiftNotices } from '@/features/rota/components/rota-page/rota-grid/use-shift-notices/use-shift-notices';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type AddShiftWarningsProps = { rotaRef: RotaRef; closeOfShiftDepartment: CloseOfShiftDepartment };

export function AddShiftWarnings({ rotaRef, closeOfShiftDepartment }: AddShiftWarningsProps) {
  const rest = useRestSentencesOfForm({ rotaRef, closeOfShiftDepartment, shiftId: undefined, saved: null });
  const notices = useShiftNotices(rotaRef, closeOfShiftDepartment);

  return <ShiftWarningsLine warnings={[...rest, ...notices]} />;
}
