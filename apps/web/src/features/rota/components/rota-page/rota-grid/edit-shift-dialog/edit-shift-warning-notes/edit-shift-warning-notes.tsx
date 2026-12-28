import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useRestSentencesOfForm } from '@/features/rota/components/rota-page/rota-grid/use-rest-sentences-of-form/use-rest-sentences-of-form';
import { dailyRestWarningsOn } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { WarningNotices } from '@/features/rota/components/rota-page/rota-grid/warning-notices/warning-notices';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftWarningNotesProps = {
  rotaRef: RotaRef;
  shift: Shift;
  closeSentences: ShiftWarningSentence[];
  maximumHoursSentences: ShiftWarningSentence[];
};

function textOf({ text }: ShiftWarningSentence) {
  return text;
}

export function EditShiftWarningNotes(props: EditShiftWarningNotesProps) {
  const { rotaRef, shift, closeSentences, maximumHoursSentences } = props;
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const restSentences = useRestSentencesOfForm({
    rotaRef,
    closeOfShiftDepartment: useCloseOfRotaDepartment(rotaRef),
    shiftId: shift.id,
    saved: {
      values: shiftFormValues({ shift, timeZone }),
      restWarnings: dailyRestWarningsOn(restWarnings, shift.id),
    },
  });
  return (
    <WarningNotices notices={[...closeSentences.map(textOf), ...restSentences, ...maximumHoursSentences.map(textOf)]} />
  );
}
