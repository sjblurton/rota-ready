import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { AddSpecialDayForm } from '@/features/special-days/components/add-special-day-form/add-special-day-form';

export function AddSpecialDayDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="self-start">
          {t('specialDays.add')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{t('specialDays.form.addTitle')}</DialogTitle>
          <DialogDescription className="break-words">{t('specialDays.form.description')}</DialogDescription>
        </DialogHeader>
        <AddSpecialDayForm venueId={venueId} bankHoliday={null} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
