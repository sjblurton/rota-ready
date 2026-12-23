import { useId, useState } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useFocusAfterRemoval } from '../use-focus-after-removal/use-focus-after-removal';

function usePanelDialog() {
  const [open, setOpen] = useState(false);
  const { triggerRef, rememberWhereFocusGoes, moveFocusAfterClosing } = useFocusAfterRemoval();

  function closeBeforeRemoving() {
    const next = rememberWhereFocusGoes();
    setOpen(false);
    return next;
  }

  return { open, setOpen, triggerRef, moveFocusAfterClosing, closeBeforeRemoving };
}

export function useStaffMemberPanel() {
  const isPhone = usePhoneLayout();
  const descriptionId = useId();
  const dialog = usePanelDialog();
  return { isPhone, descriptionId, ...dialog };
}
