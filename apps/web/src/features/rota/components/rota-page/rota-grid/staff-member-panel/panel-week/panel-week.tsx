import type { StaffMember } from '@rota-ready/shared';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PanelRemoveFromRotaButton } from './panel-remove-from-rota-button/panel-remove-from-rota-button';
import { WeekShifts } from './week-shifts/week-shifts';

interface PanelWeekProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  canRemove: boolean;
  beforeRemoving: () => HTMLElement | null;
}

export function PanelWeek({ rotaRef, staffMember, canRemove, beforeRemoving }: PanelWeekProps) {
  return (
    <>
      <WeekShifts rotaRef={rotaRef} staffMemberId={staffMember.id} />
      {canRemove && (
        <PanelRemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} beforeRemoving={beforeRemoving} />
      )}
    </>
  );
}
