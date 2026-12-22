import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';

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
    return (
      <DialogActions
        second={{ label: t('staff.sections.cancel'), onClick: onCancel }}
        main={{ label: submitLabel, isSubmit: true, isDisabled: isSaving }}
      />
    );
  }
  return <div className="flex gap-2">{buttons}</div>;
}
