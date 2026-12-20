import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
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
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className="h-auto min-h-8 w-full flex-1 text-muted-foreground/60 hover:text-foreground"
          aria-label={t('rota.addShift.label', where)}
        >
          <Plus aria-hidden="true" />
        </Button>
      }
      title={t('rota.addShift.title')}
      description={t('rota.addShift.description', where)}
    >
      <AddShiftForm rotaRef={rotaRef} staffMember={staffMember} day={day} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
