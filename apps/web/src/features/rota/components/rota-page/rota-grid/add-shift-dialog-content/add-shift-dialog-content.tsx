import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { UnavailableDayNotice } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-notice/unavailable-day-notice';
import { AddShiftForm } from './add-shift-form/add-shift-form';

interface AddShiftDialogContentProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  unavailable: UnavailableDay | null;
  onDone: () => void;
}

export function AddShiftDialogContent({ rotaRef, staffMember, day, unavailable, onDone }: AddShiftDialogContentProps) {
  const { t } = useTranslation();
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t('rota.addShift.title')}</DialogTitle>
        <DialogDescription>{t('rota.addShift.description', where)}</DialogDescription>
      </DialogHeader>
      {unavailable && <UnavailableDayNotice venueId={rotaRef.venueId} unavailable={unavailable} />}
      <AddShiftForm rotaRef={rotaRef} staffMember={staffMember} day={day} onDone={onDone} />
    </DialogContent>
  );
}
