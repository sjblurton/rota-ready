import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { isAtStaffMemberLimit } from '@/features/staff-members/utils/is-at-staff-member-limit/is-at-staff-member-limit';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

interface NewStaffMemberRowDialogProps {
  rotaRef: RotaRef;
  onAdded?: (() => void) | undefined;
}

export function NewStaffMemberRowDialog({ rotaRef, onAdded }: NewStaffMemberRowDialogProps) {
  const { t } = useTranslation();
  const limitId = useId();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const [open, setOpen] = useState(false);
  const rowMutation = useAddRow(rotaRef, {
    onSuccess: () => {
      setOpen(false);
      onAdded?.();
    },
  });
  const isAtLimit = isAtStaffMemberLimit(staffMembers, venue.plan);

  return (
    <div className="flex flex-col gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <FullSizeButton
            type="button"
            variant="outline"
            className="self-start max-lg:w-full max-lg:py-2 max-lg:whitespace-normal"
            disabled={isAtLimit}
            aria-describedby={isAtLimit ? limitId : undefined}
          >
            {t('rota.addRow.newStaffMember')}
          </FullSizeButton>
        </DialogTrigger>
        <DialogContent size="wide">
          <DialogHeader>
            <DialogTitle>{t('rota.addRow.newStaffMemberTitle')}</DialogTitle>
            <DialogDescription>{t('rota.addRow.newStaffMemberDescription')}</DialogDescription>
          </DialogHeader>
          <AddStaffMemberForm
            layout="dialog"
            venueId={rotaRef.venueId}
            departmentId={rotaRef.departmentId}
            isSavingAfterAdd={rowMutation.isPending}
            onAdded={(added) => rowMutation.mutate({ staffMemberId: added.id })}
          />
        </DialogContent>
      </Dialog>
      {isAtLimit && (
        <p id={limitId} className="text-sm text-muted-foreground">
          {t('errors.staffMemberLimitReached')}
        </p>
      )}
    </div>
  );
}
