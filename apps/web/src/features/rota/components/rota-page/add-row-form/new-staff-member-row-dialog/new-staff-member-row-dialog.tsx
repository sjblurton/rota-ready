import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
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
  const isAtLimit = staffMembers.length >= planAllows[venue.plan].staffMemberLimit;

  return (
    <div className="flex flex-col gap-1">
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={isAtLimit}
            aria-describedby={isAtLimit ? limitId : undefined}
          >
            {t('rota.addRow.newStaffMember')}
          </Button>
        }
        title={t('rota.addRow.newStaffMemberTitle')}
        description={t('rota.addRow.newStaffMemberDescription')}
        size="wide"
      >
        <AddStaffMemberForm
          inDialog
          venueId={rotaRef.venueId}
          departmentId={rotaRef.departmentId}
          onAdded={(added) => rowMutation.mutate({ staffMemberId: added.id })}
        />
      </FormDialog>
      {isAtLimit && (
        <p id={limitId} className="text-sm text-muted-foreground">
          {t('errors.staffMemberLimitReached')}
        </p>
      )}
    </div>
  );
}
