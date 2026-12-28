import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { DaysWorkedSections } from '@/features/rota/components/days-worked-sections/days-worked-sections';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';

interface PersonWeekendsDialogProps {
  rotaRef: RotaRef;
  staffMemberId: string;
  name: string;
}

export function PersonWeekendsDialog({ rotaRef, staffMemberId, name }: PersonWeekendsDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger className="self-start text-start font-semibold wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
        {name}
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{t('rota.compare.personWeekends')}</DialogDescription>
        </DialogHeader>
        <DialogBody gap="loose">
          <DaysWorkedSections {...rotaRef} staffMemberId={staffMemberId} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
