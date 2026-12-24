import { useRef } from 'react';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

interface UseAddStaffMemberDialogArguments {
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

export function useAddStaffMemberDialog({ isLastPlace, onAdded, focusList }: UseAddStaffMemberDialogArguments) {
  const dialog = useGuardedDialog();
  const { rememberLastPlace, focusListIfButtonGone } = useFocusAfterLastPlace(focusList);

  function finish() {
    rememberLastPlace(isLastPlace);
    onAdded();
    dialog.close();
  }

  return { ...dialog, finish, focusListIfButtonGone };
}
