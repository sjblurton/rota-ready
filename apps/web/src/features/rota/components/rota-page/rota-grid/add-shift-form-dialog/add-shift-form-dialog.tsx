import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        {...(onCloseAutoFocus || isPhone || !trigger ? { onCloseAutoFocus: onCloseAutoFocus ?? focusAfter } : {})}
      >
        <DialogHeader>
          <DialogTitle>{t('rota.addShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.addShift.description', where)}</DialogDescription>
        </DialogHeader>
        <AddShiftForm
          rotaRef={rotaRef}
          staffMember={staffMember}
          day={day}
          showUnavailable={isPhone}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
