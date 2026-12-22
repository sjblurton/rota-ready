import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { ShiftWarningDescriptions } from './shift-warning-descriptions/shift-warning-descriptions';
import { PhoneShiftStatusWords } from './phone-shift-status-words/phone-shift-status-words';
import { PhoneShiftTrigger } from './phone-shift-trigger/phone-shift-trigger';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { shiftButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftDialogProps = {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
} & ({ layout: 'computer' } | { layout: 'phone'; onAddAnother: (saved: Shift) => void });

export function EditShiftDialog(props: EditShiftDialogProps) {
  const { rotaRef, shift, times, layout } = props;
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const shownOpening = useRef<number | undefined>(undefined);
  const finishedOpening = useRef<number | undefined>(undefined);

  function changeOpen(isNextOpen: boolean) {
    const nextOpening = opening + 1;
    if (isNextOpen) {
      setOpening(nextOpening);
    }
    shownOpening.current = isNextOpen ? nextOpening : undefined;
    setOpen(isNextOpen);
  }

  function finishOpening() {
    finishedOpening.current = opening;
    setOpen(false);
  }

  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const warnings = useShiftWarnings(rotaRef, shift);
  const staffMember = staffMembers.find(({ id }) => id === shift.staffMemberId);
  const { date } = shiftFormValues({ shift, timeZone });
  const summary: ShiftSummary = { name: staffMember?.name, day: formatLocalDate(date), times };

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={changeOpen}
        trigger={
          layout === 'phone' ? (
            <PhoneShiftTrigger
              rotaRef={rotaRef}
              shift={shift}
              label={t('rota.editShift.label', summary)}
              warned={warnings.sentences.length > 0}
              id={shiftButtonId(shift.id)}
              aria-describedby={warnings.describedBy}
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto px-1 py-0.5 font-normal"
              aria-label={t('rota.editShift.label', summary)}
              id={shiftButtonId(shift.id)}
              aria-describedby={warnings.describedBy}
            >
              {times}
            </Button>
          )
        }
        title={t('rota.editShift.title')}
        description={t('rota.editShift.description', summary)}
      >
        {layout === 'phone' && shift.declineReason && (
          <p className="text-sm">{t('rota.editShift.declineReason', { reason: shift.declineReason })}</p>
        )}
        {layout === 'phone' && <PhoneShiftStatusWords rotaRef={rotaRef} shift={shift} />}
        <ShiftWarningNotes sentences={warnings.sentencesTheFormDoesNotShow} />
        <EditShiftForm
          rotaRef={rotaRef}
          shift={shift}
          summary={summary}
          isOpen={() => shownOpening.current === opening && finishedOpening.current !== opening}
          onDone={finishOpening}
          showUnavailable={layout === 'phone'}
          onAddAnother={
            props.layout === 'phone'
              ? (saved) => {
                  if (shownOpening.current !== opening) {
                    return;
                  }
                  setOpen(false);
                  props.onAddAnother(saved);
                }
              : undefined
          }
        />
      </FormDialog>
      <ShiftWarningDescriptions sentences={warnings.sentences} />
    </>
  );
}
