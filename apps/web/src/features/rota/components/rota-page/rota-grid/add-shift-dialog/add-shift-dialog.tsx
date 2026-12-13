import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftForm } from './add-shift-form/add-shift-form';

interface AddShiftDialogProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
}

export function AddShiftDialog({ rotaRef, staffMember, day }: AddShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-auto min-h-8 w-full flex-1 text-muted-foreground/60 hover:text-foreground"
          aria-label={t('rota.addShift.label', where)}
        >
          <Plus aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rota.addShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.addShift.description', where)}</DialogDescription>
        </DialogHeader>
        <AddShiftForm rotaRef={rotaRef} staffMember={staffMember} day={day} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
