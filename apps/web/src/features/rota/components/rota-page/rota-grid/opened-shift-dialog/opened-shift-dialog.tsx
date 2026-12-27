import { useSuspenseQuery } from '@tanstack/react-query';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { coverRequestButtonId, weekHeadingId } from '../../focus-target-ids/focus-target-ids';
import { useOpenedShift } from '../../use-opened-shift/use-opened-shift';
import { useRotaFocusTargets } from '../../use-rota-focus-targets/use-rota-focus-targets';
import { EditShiftDialog } from '../edit-shift-dialog/edit-shift-dialog';

export function OpenedShiftDialog({ rotaRef }: { rotaRef: RotaRef }) {
  const { opened, setOpened } = useOpenedShift();
  const focusTargets = useRotaFocusTargets();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const shiftTimes = useShiftTimesFormat(venue.timeZone);
  const shift =
    opened?.departmentId === rotaRef.departmentId ? rota.shifts.find(({ id }) => id === opened.shiftId) : undefined;

  if (!shift) {
    return null;
  }

  function onClosed(shiftId: string) {
    setOpened(null);
    if (!focusTargets.focus(coverRequestButtonId(shiftId))) {
      focusTargets.focus(weekHeadingId);
    }
  }

  return (
    <EditShiftDialog
      key={shift.id}
      rotaRef={rotaRef}
      shift={shift}
      times={shiftTimes.times(shift)}
      isOpenOnMount
      onClosed={() => onClosed(shift.id)}
    />
  );
}
