import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { UnavailableDayNotice } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-notice/unavailable-day-notice';
import { useFocusAfterAddShift } from './use-focus-after-add-shift';
import { AddShiftForm } from './add-shift-form/add-shift-form';

interface AddShiftFormDialogProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  unavailable: UnavailableDay | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactNode;
  phone: boolean;
}

export function AddShiftFormDialog({
  rotaRef,
  staffMember,
  day,
  unavailable,
  open,
  onOpenChange,
  trigger,
  phone,
}: AddShiftFormDialogProps) {
  const { t } = useTranslation();
  const focusAfter = useFocusAfterAddShift({ rotaRef, staffMember, day, hasTrigger: trigger !== undefined });
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={trigger}
      {...(phone ? { onCloseAutoFocus: focusAfter } : {})}
      title={t('rota.addShift.title')}
      description={t('rota.addShift.description', where)}
    >
      {unavailable && (
        <UnavailableDayNotice venueId={rotaRef.venueId} name={staffMember.name} unavailable={unavailable} />
      )}
      <AddShiftForm rotaRef={rotaRef} staffMember={staffMember} day={day} onDone={() => onOpenChange(false)} />
    </FormDialog>
  );
}
