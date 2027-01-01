import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useRestSentencesOfForm } from '@/features/rota/components/rota-page/rota-grid/use-rest-sentences-of-form/use-rest-sentences-of-form';
import { dailyRestWarningsOn } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useShiftNotices } from '@/features/rota/components/rota-page/rota-grid/use-shift-notices/use-shift-notices';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftWarningNotesProps = {
  rotaRef: RotaRef;
  shift: Shift;
  closeSentences: ShiftWarningSentence[];
  maximumHoursSentences: ShiftWarningSentence[];
};

export function EditShiftWarningNotes(props: EditShiftWarningNotesProps) {
  const { rotaRef, shift, closeSentences, maximumHoursSentences } = props;
  const { t } = useTranslation();
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const restSentences = useRestSentencesOfForm({
    rotaRef,
    closeOfShiftDepartment,
    shiftId: shift.id,
    saved: {
      values: shiftFormValues({ shift, timeZone }),
      restWarnings: dailyRestWarningsOn(restWarnings, shift.id),
    },
  });
  const notices = useShiftNotices(rotaRef, closeOfShiftDepartment);
  return (
    <ShiftWarningsLine
      warnings={[
        ...notices,
        ...closeSentences.map(({ text }) => ({ title: text, text })),
        ...restSentences,
        ...maximumHoursSentences.map(({ text }) => ({ title: t('rota.shiftWarningTitle.maximumHours'), text })),
      ]}
    />
  );
}
