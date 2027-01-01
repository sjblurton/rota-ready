import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { NewStaffMemberRowDialog } from './new-staff-member-row-dialog/new-staff-member-row-dialog';

interface NewStaffMemberProps {
  rotaRef: RotaRef;
  onAdded?: (() => void) | undefined;
}

export function NewStaffMember({ rotaRef, onAdded }: NewStaffMemberProps) {
  if (useIsManagerOf(rotaRef.venueId)) {
    return null;
  }
  return <NewStaffMemberRowDialog rotaRef={rotaRef} onAdded={onAdded} />;
}
