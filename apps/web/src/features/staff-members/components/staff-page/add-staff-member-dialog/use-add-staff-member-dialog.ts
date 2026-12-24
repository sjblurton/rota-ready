import { useRef } from 'react';
import { useIsAddingStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

interface UseAddStaffMemberDialogArguments {
  venueId: string;
  isLastPlace: boolean;
  onAdded: () => void;
  focusList: () => void;
}

function useFocusAfterLastPlace(focusList: () => void) {
  const filledLastPlaceRef = useRef(false);

  function rememberLastPlace(isLastPlace: boolean) {
    filledLastPlaceRef.current = isLastPlace;
  }

  function focusListIfButtonGone(event: Event) {
    if (!filledLastPlaceRef.current) {
      return;
    }
    filledLastPlaceRef.current = false;
    event.preventDefault();
    focusList();
  }

  return { rememberLastPlace, focusListIfButtonGone };
}

export function useAddStaffMemberDialog({
  venueId,
  isLastPlace,
  onAdded,
  focusList,
}: UseAddStaffMemberDialogArguments) {
  const dialog = useGuardedDialog();
  const isAdding = useIsAddingStaffMember(venueId);
  const { rememberLastPlace, focusListIfButtonGone } = useFocusAfterLastPlace(focusList);

  function finish() {
    rememberLastPlace(isLastPlace);
    onAdded();
    dialog.close();
  }

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen && isAdding) {
      return;
    }
    dialog.changeOpen(isNextOpen);
  }

  return { ...dialog, changeOpen, finish, focusListIfButtonGone };
}
