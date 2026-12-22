import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useFocusAfterAddShift } from './use-focus-after-add-shift';
import { AddShiftForm } from './add-shift-form/add-shift-form';

interface AddShiftFormDialogProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  trigger?: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
}

export function AddShiftFormDialog({
  rotaRef,
  staffMember,
  day,
  open,
  onOpenChange,
  trigger,
  onCloseAutoFocus,
}: AddShiftFormDialogProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const focusAfter = useFocusAfterAddShift({ rotaRef, staffMember, day, hasTrigger: trigger !== undefined });
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={trigger}
      {...(onCloseAutoFocus || isPhone ? { onCloseAutoFocus: onCloseAutoFocus ?? focusAfter } : {})}
      title={t('rota.addShift.title')}
      description={t('rota.addShift.description', where)}
    >
      <AddShiftForm
        rotaRef={rotaRef}
        staffMember={staffMember}
        day={day}
        showUnavailable={isPhone}
        onDone={() => onOpenChange(false)}
      />
    </FormDialog>
  );
}
