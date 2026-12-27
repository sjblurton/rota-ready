import type { Shift } from '@rota-ready/shared';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { useRestSentencesOfForm } from './use-rest-sentences-of-form/use-rest-sentences-of-form';

type EditShiftWarningNotesProps = {
  rotaRef: RotaRef;
  shift: Shift;
  closeWarnings: ShiftWarningSentence[];
  savedRestSentences: ShiftWarningSentence[];
  maximumHoursSentences: ShiftWarningSentence[];
};

export function EditShiftWarningNotes({
  rotaRef,
  shift,
  closeWarnings,
  savedRestSentences,
  maximumHoursSentences,
}: EditShiftWarningNotesProps) {
  const restSentences = useRestSentencesOfForm({ rotaRef, shift, savedRestSentences });
  return <ShiftWarningNotes sentences={[...closeWarnings, ...restSentences, ...maximumHoursSentences]} />;
}
