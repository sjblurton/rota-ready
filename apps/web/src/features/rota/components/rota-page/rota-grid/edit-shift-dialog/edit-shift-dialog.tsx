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
} & (
  | { layout: 'computer' }
  | {
      layout: 'day';
      isOpen: boolean;
      onOpenChange: (isOpen: boolean) => void;
      onCloseAutoFocus: (event: Event) => void;
    }
  | { layout: 'phone'; onAddAnother: (saved: Shift) => void }
);

export function EditShiftDialog(props: EditShiftDialogProps) {
  const { rotaRef, shift, times, layout } = props;
  const { t } = useTranslation();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = props.layout === 'day' ? props.isOpen : ownOpen;
  const setOpen = props.layout === 'day' ? props.onOpenChange : setOwnOpen;
  const [opening, setOpening] = useState(0);
  const shownOpening = useRef<number | undefined>(undefined);
  const finishedOpening = useRef<number | undefined>(undefined);

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setOpening(opening + 1);
    }
    shownOpening.current = isNextOpen ? opening + 1 : undefined;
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

  function shiftTrigger() {
    if (layout === 'phone') {
      return (
        <PhoneShiftTrigger
          rotaRef={rotaRef}
          shift={shift}
          label={t('rota.editShift.label', summary)}
          warned={warnings.sentences.length > 0}
          id={shiftButtonId(shift.id)}
          aria-describedby={warnings.describedBy}
        />
      );
    }
    if (layout === 'day') {
      return undefined;
    }
    return (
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
    );
  }

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={changeOpen}
        trigger={shiftTrigger()}
        {...(props.layout === 'day' ? { onCloseAutoFocus: props.onCloseAutoFocus } : {})}
        title={t('rota.editShift.title')}
        description={t('rota.editShift.description', summary)}
      >
        {layout !== 'computer' && shift.declineReason && (
          <p className="text-sm">{t('rota.editShift.declineReason', { reason: shift.declineReason })}</p>
        )}
        {layout !== 'computer' && <PhoneShiftStatusWords rotaRef={rotaRef} shift={shift} />}
        <ShiftWarningNotes sentences={warnings.sentencesTheFormDoesNotShow} />
        <EditShiftForm
          rotaRef={rotaRef}
          shift={shift}
          summary={summary}
          isOpen={() =>
            (props.layout === 'day' ? open : shownOpening.current === opening) && finishedOpening.current !== opening
          }
          onDone={finishOpening}
          showUnavailable={layout !== 'computer'}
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
