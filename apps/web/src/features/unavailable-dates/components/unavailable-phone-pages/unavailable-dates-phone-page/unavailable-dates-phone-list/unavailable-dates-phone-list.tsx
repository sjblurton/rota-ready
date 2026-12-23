import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import { UnavailableDateList } from '@/features/unavailable-dates/components/unavailable-date-list/unavailable-date-list';
import { AddUnavailableDatePageForm } from './add-unavailable-date-page-form/add-unavailable-date-page-form';
import { useAddUnavailableDatePage } from './use-add-unavailable-date-page';

interface UnavailableDatesPhoneListProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesPhoneList({ venueId, staffMember }: UnavailableDatesPhoneListProps) {
  const { t } = useTranslation();
  const add = useAddUnavailableDatePage({ venueId, staffMemberId: staffMember.id });

  return (
    <>
      <DialogBody>
        <p className="text-sm text-muted-foreground">{t('unavailableDates.explainer', { name: staffMember.name })}</p>
        <UnavailableDateList venueId={venueId} staffMember={staffMember} />
        <UnavailableClashList
          venueId={venueId}
          staffMemberName={staffMember.name}
          clashingShifts={add.clashingShifts}
        />
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">{t('staff.sections.back')}</Button>
        </DialogClose>
        <Dialog open={add.isOpen} onOpenChange={add.changeOpen}>
          <DialogTrigger asChild>
            <Button>{t('unavailableDates.add')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('unavailableDates.add')}</DialogTitle>
              <DialogDescription>{staffMember.name}</DialogDescription>
            </DialogHeader>
            <LeaveGuardContext value={add.leaveGuard}>
              <AddUnavailableDatePageForm isSaving={add.isSaving} onSave={add.save} />
            </LeaveGuardContext>
          </DialogContent>
        </Dialog>
      </DialogFooter>
    </>
  );
}
