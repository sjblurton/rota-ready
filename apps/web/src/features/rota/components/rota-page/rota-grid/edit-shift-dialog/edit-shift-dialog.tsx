import type { Shift } from '@rota-ready/shared';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { PhoneShiftMarkList } from './phone-shift-mark-list/phone-shift-mark-list';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useDaySheetHeading } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type EditShiftDialogProps = {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
  onAddAnother?: ((saved: Shift) => void) | undefined;
  children: ReactNode;
};

export function EditShiftDialog({ rotaRef, shift, times, onAddAnother, children }: EditShiftDialogProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const [isOpen, setIsOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const openForOwner = useRef(false);
  const daySheetHeading = useDaySheetHeading();
  const warnings = useShiftWarnings(rotaRef, shift);
  const closeWarnings = [
    ...(shift.noCloseTime ? [{ id: 'no-close-time', text: t('rota.noCloseTime') }] : []),
    ...(shift.notFollowingClose ? [{ id: 'not-following-close', text: t('rota.notFollowingClose') }] : []),
  ];
  const summary: ShiftSummary = useShiftSummary({ rotaRef, shift, times });

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setOpening((previous) => previous + 1);
    }
    openForOwner.current = isNextOpen;
    setIsOpen(isNextOpen);
  }

  function focusWorkingHeadingWhenTriggerIsGone(event: Event) {
    const heading = daySheetHeading?.current;
    if (!heading || trigger.current) {
      return;
    }
    event.preventDefault();
    heading.focus();
  }

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger ref={trigger} asChild>
        {children}
      </DialogTrigger>
      <DialogContent size="wide" onCloseAutoFocus={focusWorkingHeadingWhenTriggerIsGone}>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
        <EditShiftForm
          key={opening}
          rotaRef={rotaRef}
          shift={shift}
          summary={summary}
          isOpen={() => openForOwner.current}
          onDone={() => changeOpen(false)}
          isPhone={isPhone}
          onAddAnother={
            onAddAnother &&
            ((saved) => {
              changeOpen(false);
              onAddAnother(saved);
            })
          }
        >
          {isPhone && <PhoneShiftMarkList rotaRef={rotaRef} shift={shift} />}
          <ShiftWarningNotes sentences={[...(isPhone ? closeWarnings : []), ...warnings.sentencesTheFormDoesNotShow]} />
        </EditShiftForm>
      </DialogContent>
    </Dialog>
  );
}
