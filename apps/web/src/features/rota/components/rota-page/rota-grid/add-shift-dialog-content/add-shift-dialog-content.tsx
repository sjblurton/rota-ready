import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftForm } from '@/features/rota/components/rota-page/rota-grid/add-shift-dialog-content/add-shift-form/add-shift-form';

interface AddShiftDialogContentProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  onDone: () => void;
}

export function AddShiftDialogContent({ rotaRef, staffMember, day, onDone }: AddShiftDialogContentProps) {
  const { t } = useTranslation();
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t('rota.addShift.title')}</DialogTitle>
        <DialogDescription>{t('rota.addShift.description', where)}</DialogDescription>
      </DialogHeader>
      <AddShiftForm rotaRef={rotaRef} staffMember={staffMember} day={day} onDone={onDone} />
    </DialogContent>
  );
}
