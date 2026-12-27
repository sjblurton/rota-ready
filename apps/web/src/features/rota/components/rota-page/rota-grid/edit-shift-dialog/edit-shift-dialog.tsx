import type { Shift } from '@rota-ready/shared';
import type { ReactNode } from 'react';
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
import { EditShiftWarningNotes } from './edit-shift-warning-notes/edit-shift-warning-notes';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { useEditShiftDialog } from './use-edit-shift-dialog/use-edit-shift-dialog';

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
  const { isOpen, opening, changeOpen, close, isOpenForOwner, leaveGuard, trigger, ...focus } = useEditShiftDialog();
  const warnings = useShiftWarnings(rotaRef, shift);
  const closeWarnings = [
    ...(shift.noCloseTime ? [{ id: 'no-close-time', text: t('rota.noCloseTime') }] : []),
    ...(shift.notFollowingClose ? [{ id: 'not-following-close', text: t('rota.notFollowingClose') }] : []),
  ];
  const summary: ShiftSummary = useShiftSummary({ rotaRef, shift, times });

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger ref={trigger} asChild>
        {children}
      </DialogTrigger>
      <DialogContent size="wide" onCloseAutoFocus={focus.focusWorkingHeadingWhenTriggerIsGone}>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
        <LeaveGuardContext value={leaveGuard}>
          <EditShiftForm
            key={opening}
            rotaRef={rotaRef}
            shift={shift}
            summary={summary}
            isOpen={isOpenForOwner}
            onDone={close}
            onAddAnother={
              onAddAnother &&
              ((saved) => {
                close();
                onAddAnother(saved);
              })
            }
          >
            {isPhone && <PhoneShiftMarkList rotaRef={rotaRef} shift={shift} />}
            <EditShiftWarningNotes
              rotaRef={rotaRef}
              shift={shift}
              closeWarnings={isPhone ? closeWarnings : []}
              savedRestSentences={warnings.restSentences}
              maximumHoursSentences={warnings.maximumHoursSentences}
            />
          </EditShiftForm>
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
