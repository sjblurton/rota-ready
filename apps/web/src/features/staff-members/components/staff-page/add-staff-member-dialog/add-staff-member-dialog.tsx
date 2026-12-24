import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useAddStaffMemberDialog } from './use-add-staff-member-dialog';

interface AddStaffMemberDialogProps {
  venueId: string;
  canAdd: boolean;
  isLastPlace: boolean;
  onAdded: () => void;
  focusList: () => void;
}

export function AddStaffMemberDialog({ venueId, canAdd, isLastPlace, onAdded, focusList }: AddStaffMemberDialogProps) {
  const { t } = useTranslation();
  const dialog = useAddStaffMemberDialog({ venueId, isLastPlace, onAdded, focusList });

  return (
    <Dialog open={dialog.isOpen} onOpenChange={dialog.changeOpen}>
      {canAdd && (
        <div
          data-slot="add-staff-member-bar"
          className="fixed inset-x-0 bottom-0 z-40 box-border flex h-(--bottom-bar-height) items-start border-t bg-background px-4 pt-3"
        >
          <DialogTrigger asChild>
            <Button type="button" className="h-12.5 w-full text-base font-semibold">
              {t('staff.add.title')}
            </Button>
          </DialogTrigger>
        </div>
      )}
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={dialog.focusListIfButtonGone}>
        <DialogHeader>
          <DialogTitle>{t('staff.add.title')}</DialogTitle>
        </DialogHeader>
        <LeaveGuardContext value={dialog.leaveGuard}>
          <AddStaffMemberForm venueId={venueId} layout="phoneDialog" onAdded={dialog.finish} />
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
