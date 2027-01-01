import type { Shift } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftDescription } from './edit-shift-description/edit-shift-description';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { CoverRequestNote } from './cover-request-note/cover-request-note';
import { PhoneShiftMarkList } from './phone-shift-mark-list/phone-shift-mark-list';
import { EditShiftWarningNotes } from './edit-shift-warning-notes/edit-shift-warning-notes';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useSeenShift } from './use-seen-shift/use-seen-shift';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { useEditShiftDialog } from './use-edit-shift-dialog/use-edit-shift-dialog';

type EditShiftDialogProps = {
  rotaRef: RotaRef;
  shift: Shift;
  onAddAnother?: ((saved: Shift) => void) | undefined;
  isOpenOnMount?: boolean;
  onClosed?: () => void;
  children?: ReactNode;
};

export function EditShiftDialog(props: EditShiftDialogProps) {
  const { rotaRef, shift, onAddAnother, isOpenOnMount = false, onClosed, children } = props;
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { isOpen, opening, changeOpen, close, isOpenForOwner, leaveGuard, trigger, ...focus } = useEditShiftDialog({
    rotaRef,
    shift,
    isOpenOnMount,
    onClosed,
  });
  const warnings = useShiftWarnings(rotaRef, shift);
  const closeWarnings = [
    ...(shift.noCloseTime ? [{ id: 'no-close-time', text: t('rota.noCloseTime') }] : []),
    ...(shift.notFollowingClose ? [{ id: 'not-following-close', text: t('rota.notFollowingClose') }] : []),
  ];
  const { seen, takeTheirs } = useSeenShift(shift, opening);
  const { timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);
  const summary: ShiftSummary = useShiftSummary({ rotaRef, shift: seen, times: shiftTimes.times(seen) });

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      {children && (
        <DialogTrigger ref={trigger} asChild>
          {children}
        </DialogTrigger>
      )}
      <DialogContent size="wide" onCloseAutoFocus={focus.onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <EditShiftDescription key={`${opening}-${seen.version}`} summary={summary} />
        </DialogHeader>
        <LeaveGuardContext value={leaveGuard}>
          <EditShiftForm
            key={opening}
            rotaRef={rotaRef}
            seen={seen}
            onTakeTheirs={takeTheirs}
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
            warnings={
              <EditShiftWarningNotes
                rotaRef={rotaRef}
                shift={shift}
                closeSentences={isPhone ? closeWarnings : []}
                maximumHoursSentences={warnings.maximumHoursSentences}
              />
            }
          >
            {isPhone ? (
              <PhoneShiftMarkList rotaRef={rotaRef} shift={shift} />
            ) : (
              <CoverRequestNote coverRequest={shift.coverRequest} />
            )}
          </EditShiftForm>
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
