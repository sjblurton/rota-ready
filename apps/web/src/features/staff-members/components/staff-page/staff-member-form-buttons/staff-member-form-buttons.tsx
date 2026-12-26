import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { Button } from '@/shadcn/components/ui/button';
import { CancelButton } from './cancel-button/cancel-button';

export type StaffMemberFormLayout = 'accordion' | 'dialog';

interface StaffMemberFormButtonsProps {
  layout: StaffMemberFormLayout;
  submitLabel: string;
  isSaving: boolean;
  onCancel: () => void;
}

export function StaffMemberFormButtons({ layout, submitLabel, isSaving, onCancel }: StaffMemberFormButtonsProps) {
  const { t } = useTranslation();

  if (layout === 'dialog') {
    return (
      <DialogFooter>
        <Button type="submit" disabled={isSaving}>
          {t('staff.sections.save')}
        </Button>
      </DialogFooter>
    );
  }
  return (
    <div className="flex gap-2">
      <Button type="submit" disabled={isSaving}>
        {submitLabel}
      </Button>
      <CancelButton onCancel={onCancel} />
    </div>
  );
}
