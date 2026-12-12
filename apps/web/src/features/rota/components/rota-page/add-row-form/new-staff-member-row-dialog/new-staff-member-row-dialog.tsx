import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function NewStaffMemberRowDialog({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const limitId = useId();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const [open, setOpen] = useState(false);
  const addRow = useAddRow(rotaRef, { onSuccess: () => setOpen(false) });
  const atLimit = staffMembers.length >= planAllows[venue.plan].staffMemberLimit;

  return (
    <div className="flex flex-col gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={atLimit}
            aria-describedby={atLimit ? limitId : undefined}
          >
            {t('rota.addRow.newStaffMember')}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('rota.addRow.newStaffMemberTitle')}</DialogTitle>
            <DialogDescription>{t('rota.addRow.newStaffMemberDescription')}</DialogDescription>
          </DialogHeader>
          <AddStaffMemberForm
            venueId={rotaRef.venueId}
            departmentId={rotaRef.departmentId}
            onAdded={(added) => addRow.mutate({ staffMemberId: added.id })}
          />
        </DialogContent>
      </Dialog>
      {atLimit && (
        <p id={limitId} className="text-sm text-muted-foreground">
          {t('errors.staffMemberLimitReached')}
        </p>
      )}
    </div>
  );
}
