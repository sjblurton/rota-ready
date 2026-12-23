import { useId, useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useFocusAfterRemoval } from '../use-focus-after-removal/use-focus-after-removal';

type UseStaffMemberPanelArguments = { rotaRef: RotaRef; staffMemberId: string };

function usePanelDialog(arguments_: UseStaffMemberPanelArguments) {
  const [open, setOpen] = useState(false);
  const { triggerRef, rememberWhereFocusGoes, moveFocusAfterClosing } = useFocusAfterRemoval(arguments_);

  function closeBeforeRemoving() {
    const next = rememberWhereFocusGoes();
    setOpen(false);
    return next;
  }

  return { open, setOpen, triggerRef, moveFocusAfterClosing, closeBeforeRemoving };
}

export function useStaffMemberPanel(arguments_: UseStaffMemberPanelArguments) {
  const isPhone = usePhoneLayout();
  const descriptionId = useId();
  const dialog = usePanelDialog(arguments_);
  return { isPhone, descriptionId, ...dialog };
}
