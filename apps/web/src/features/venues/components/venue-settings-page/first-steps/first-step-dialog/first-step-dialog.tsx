import { useTranslation } from 'react-i18next';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { OpeningHoursPhonePage } from '@/features/opening-hours/components/opening-hours-phone-page/opening-hours-phone-page';
import { RolesPhoneList } from '@/features/staff-members/components/roles-phone-list/roles-phone-list';
import type { FirstStepKey } from '../use-first-steps';

type FirstStepDialogProps = {
  venueId: string;
  step: FirstStepKey;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
};

export function FirstStepDialog({ venueId, step, isOpen, onOpenChange, onCloseAutoFocus }: FirstStepDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{step === 'roles' ? t('roles.card.title') : t('settings.onPhone.openingHours')}</DialogTitle>
        </DialogHeader>
        {step === 'roles' ? <RolesPhoneList venueId={venueId} /> : <OpeningHoursPhonePage venueId={venueId} />}
      </DialogContent>
    </Dialog>
  );
}
