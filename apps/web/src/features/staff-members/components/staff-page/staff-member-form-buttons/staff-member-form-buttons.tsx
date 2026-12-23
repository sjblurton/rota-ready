import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { CancelButton } from './cancel-button/cancel-button';

export type StaffMemberFormLayout = 'accordion' | 'dialog';

interface StaffMemberFormButtonsProps {
  layout: StaffMemberFormLayout;
  submitLabel: string;
  isSaving: boolean;
  onCancel: () => void;
}

export function StaffMemberFormButtons({ layout, submitLabel, isSaving, onCancel }: StaffMemberFormButtonsProps) {
  if (layout === 'dialog') {
    return (
      <DialogFooter>
        <CancelButton onCancel={onCancel} />
        <Button type="submit" disabled={isSaving}>
          {submitLabel}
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
