import type { Shift } from '@rota-ready/shared';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { ShiftWarningDescriptions } from '@/features/rota/components/rota-page/rota-grid/shift-warning-descriptions/shift-warning-descriptions';
import { PhoneShiftStatusWords } from './phone-shift-status-words/phone-shift-status-words';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { shiftButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftDialogProps = {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
} & (
  | { layout: 'computer'; open: boolean; onOpenChange: (isOpen: boolean) => void }
  | { layout: 'day'; open: boolean; onOpenChange: (isOpen: boolean) => void; onCloseAutoFocus: (event: Event) => void }
  | { layout: 'phone'; onAddAnother: (saved: Shift) => void; children: ReactNode }
);

export function EditShiftDialog(props: EditShiftDialogProps) {
  const { rotaRef, shift, times, layout } = props;
  const { t } = useTranslation();
  const [phoneOpen, setPhoneOpen] = useState(false);
  const open = props.layout === 'phone' ? phoneOpen : props.open;
  const onOpenChange = props.layout === 'phone' ? setPhoneOpen : props.onOpenChange;
  const [opening, setOpening] = useState(0);
  const shownOpening = useRef<number | undefined>(undefined);
  const finishedOpening = useRef<number | undefined>(undefined);
  const openNow = useRef(open);

  function setOpen(isNextOpen: boolean) {
    openNow.current = isNextOpen;
    onOpenChange(isNextOpen);
  }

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

  const warnings = useShiftWarnings(rotaRef, shift);
  const summary: ShiftSummary = useShiftSummary({ rotaRef, shift, times });

  function shiftTrigger() {
    if (props.layout === 'phone') {
      return props.children;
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
            (props.layout === 'day' ? openNow.current : shownOpening.current === opening) &&
            finishedOpening.current !== opening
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
      {layout !== 'phone' && <ShiftWarningDescriptions sentences={warnings.sentences} />}
    </>
  );
}
