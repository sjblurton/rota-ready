import { ShiftWarningNotes } from '@/features/rota/components/rota-page/rota-grid/shift-warning-notes/shift-warning-notes';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useRestSentencesOfForm } from '@/features/rota/components/rota-page/rota-grid/use-rest-sentences-of-form/use-rest-sentences-of-form';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type AddShiftRestNotesProps = { rotaRef: RotaRef; closeOfShiftDepartment: CloseOfShiftDepartment };

export function AddShiftRestNotes({ rotaRef, closeOfShiftDepartment }: AddShiftRestNotesProps) {
  const sentences = useRestSentencesOfForm({
    rotaRef,
    closeOfShiftDepartment,
    shiftId: undefined,
    saved: [],
  }).map((text) => ({ id: text, text }));

  return <ShiftWarningNotes sentences={sentences} />;
}
