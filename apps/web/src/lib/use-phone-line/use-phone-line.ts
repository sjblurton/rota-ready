import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

export function usePhoneLine(isSaving: boolean) {
  const dialog = useGuardedDialog();

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen || !isSaving) {
      dialog.changeOpen(isNextOpen);
    }
  }

  return { ...dialog, changeOpen };
}
