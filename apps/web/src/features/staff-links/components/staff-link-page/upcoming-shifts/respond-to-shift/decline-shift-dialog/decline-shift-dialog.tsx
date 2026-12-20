import type { StaffLinkShift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { DeclineShiftForm } from './decline-shift-form/decline-shift-form';

interface DeclineShiftDialogProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function DeclineShiftDialog({ token, shift, day, times }: DeclineShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" size="sm" aria-label={t('staffLink.page.declineLabel', { day })}>
          {t('staffLink.page.decline')}
        </Button>
      }
      title={t('staffLink.page.declineTitle', { day })}
      description={t('staffLink.page.declineDescription', { times })}
    >
      <DeclineShiftForm token={token} shift={shift} onDone={() => setOpen(false)} />
    </FormDialog>
  );
}
