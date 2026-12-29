import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cellAddButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';

type UseAddShiftDialogArguments = {
  staffMember: StaffMember;
  day: string;
  phone: { open: boolean; onOpenChange: (isOpen: boolean) => void } | undefined;
};

export function useAddShiftDialog({ staffMember, day, phone }: UseAddShiftDialogArguments) {
  const { t } = useTranslation();
  const [ownOpen, setOwnOpen] = useState(false);
  const focusTargets = useRotaFocusTargets();

  return {
    open: phone?.open ?? ownOpen,
    setOpen: phone?.onOpenChange ?? setOwnOpen,
    addButtonRef: focusTargets.register(cellAddButtonId({ staffMemberId: staffMember.id, day })),
    label: t('rota.addShift.label', { name: staffMember.name, day: formatLocalDate(day) }),
  };
}
