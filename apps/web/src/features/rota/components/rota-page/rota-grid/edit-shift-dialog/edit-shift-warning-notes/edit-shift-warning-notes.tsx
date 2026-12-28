import type { Shift } from '@rota-ready/shared';
import { ShiftWarningNotes } from '@/features/rota/components/rota-page/rota-grid/shift-warning-notes/shift-warning-notes';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useRestSentencesOfForm } from '@/features/rota/components/rota-page/rota-grid/use-rest-sentences-of-form/use-rest-sentences-of-form';
import { dailyRestWarningsOn } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftWarningNotesProps = {
  rotaRef: RotaRef;
  shift: Shift;
  closeSentences: ShiftWarningSentence[];
  maximumHoursSentences: ShiftWarningSentence[];
};

export function EditShiftWarningNotes(props: EditShiftWarningNotesProps) {
  const { rotaRef, shift, closeSentences, maximumHoursSentences } = props;
  const { restWarnings } = useRotaWeek(rotaRef);
  const restSentences = useRestSentencesOfForm({
    rotaRef,
    closeOfShiftDepartment: useCloseOfRotaDepartment(rotaRef),
    shiftId: shift.id,
    saved: dailyRestWarningsOn(restWarnings, shift.id),
  }).map((text) => ({ id: text, text }));

  return <ShiftWarningNotes sentences={[...closeSentences, ...restSentences, ...maximumHoursSentences]} />;
}
