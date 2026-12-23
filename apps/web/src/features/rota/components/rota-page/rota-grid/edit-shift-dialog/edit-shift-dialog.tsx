import type { Shift } from '@rota-ready/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { PhoneShiftStatusWords } from './phone-shift-status-words/phone-shift-status-words';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftDialogProps = {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
  onAddAnother?: ((saved: Shift) => void) | undefined;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
};

export function EditShiftDialog({
  rotaRef,
  shift,
  times,
  onAddAnother,
  onCloseAutoFocus,
  children,
}: EditShiftDialogProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const [isOpen, setIsOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const shownOpening = useRef<number | undefined>(undefined);
  const finishedOpening = useRef<number | undefined>(undefined);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function changeOpen(isNextOpen: boolean) {
    const nextOpening = opening + 1;
    if (isNextOpen) {
      setOpening(nextOpening);
    }
    shownOpening.current = isNextOpen ? nextOpening : undefined;
    setIsOpen(isNextOpen);
  }

  function finishOpening() {
    finishedOpening.current = opening;
    setIsOpen(false);
  }

  const warnings = useShiftWarnings(rotaRef, shift);
  const summary: ShiftSummary = useShiftSummary({ rotaRef, shift, times });

  return (
    <FormDialog
      open={isOpen}
      onOpenChange={changeOpen}
      trigger={children}
      {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
      title={t('rota.editShift.title')}
      description={t('rota.editShift.description', summary)}
    >
      {isPhone && shift.declineReason && (
        <p className="text-sm">{t('rota.editShift.declineReason', { reason: shift.declineReason })}</p>
      )}
      {isPhone && <PhoneShiftStatusWords rotaRef={rotaRef} shift={shift} />}
      <ShiftWarningNotes sentences={warnings.sentencesTheFormDoesNotShow} />
      <EditShiftForm
        rotaRef={rotaRef}
        shift={shift}
        summary={summary}
        isOpen={() => mounted.current && shownOpening.current === opening && finishedOpening.current !== opening}
        onDone={finishOpening}
        showUnavailable={isPhone}
        onAddAnother={
          onAddAnother &&
          ((saved) => {
            if (shownOpening.current !== opening) {
              return;
            }
            setIsOpen(false);
            onAddAnother(saved);
          })
        }
      />
    </FormDialog>
  );
}
