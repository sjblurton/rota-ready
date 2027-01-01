import { useShownRota, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { focusCoverRequests } from '../../focus-cover-requests/focus-cover-requests';
import { useOpenedShift } from '../../use-opened-shift/use-opened-shift';
import { useRotaFocusTargets } from '../../use-rota-focus-targets/use-rota-focus-targets';
import { EditShiftDialog } from '../edit-shift-dialog/edit-shift-dialog';

export function OpenedShiftDialog({ rotaRef }: { rotaRef: RotaRef }) {
  const { opened, setOpened } = useOpenedShift();
  const focusTargets = useRotaFocusTargets();
  const rota = useShownRota(rotaRef);
  const shift =
    opened?.departmentId === rotaRef.departmentId ? rota.shifts.find(({ id }) => id === opened.shiftId) : undefined;

  if (!shift) {
    return null;
  }

  function onClosed(shiftId: string) {
    setOpened(null);
    focusCoverRequests(focusTargets, shiftId);
  }

  return (
    <EditShiftDialog key={shift.id} rotaRef={rotaRef} shift={shift} isOpenOnMount onClosed={() => onClosed(shift.id)} />
  );
}
