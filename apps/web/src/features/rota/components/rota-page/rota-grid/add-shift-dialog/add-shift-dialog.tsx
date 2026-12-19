import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftDialogContent } from '@/features/rota/components/rota-page/rota-grid/add-shift-dialog-content/add-shift-dialog-content';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { PhoneAddShiftTrigger } from './phone-add-shift-trigger/phone-add-shift-trigger';

interface AddShiftDialogProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  phone?: { unavailable: UnavailableDay | null };
}

export function AddShiftDialog({ rotaRef, staffMember, day, phone }: AddShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {phone ? (
          <PhoneAddShiftTrigger label={t('rota.addShift.label', where)} unavailable={phone.unavailable} />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto min-h-8 w-full flex-1 text-muted-foreground/60 hover:text-foreground"
            aria-label={t('rota.addShift.label', where)}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
      </DialogTrigger>
      <AddShiftDialogContent
        rotaRef={rotaRef}
        staffMember={staffMember}
        day={day}
        unavailable={phone?.unavailable ?? null}
        onDone={() => setOpen(false)}
      />
    </Dialog>
  );
}
