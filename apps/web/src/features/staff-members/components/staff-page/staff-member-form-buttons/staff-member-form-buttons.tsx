import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';

export type StaffMemberFormLayout = 'accordion' | 'dialog';

interface StaffMemberFormButtonsProps {
  layout: StaffMemberFormLayout;
  submitLabel: string;
  isSaving: boolean;
  onCancel: () => void;
}

export function StaffMemberFormButtons({ layout, submitLabel, isSaving, onCancel }: StaffMemberFormButtonsProps) {
  const { t } = useTranslation();
  const buttons = (
    <>
      <Button type="submit" disabled={isSaving}>
        {submitLabel}
      </Button>
      <Button type="button" variant="outline" onClick={onCancel}>
        {t('staff.sections.cancel')}
      </Button>
    </>
  );

  if (layout === 'dialog') {
    return <DialogFooter>{buttons}</DialogFooter>;
  }
  return <div className="flex gap-2">{buttons}</div>;
}
