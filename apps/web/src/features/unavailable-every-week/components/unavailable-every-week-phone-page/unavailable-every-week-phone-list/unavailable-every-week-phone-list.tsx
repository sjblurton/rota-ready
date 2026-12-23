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
import { UnavailableEveryWeekList } from '@/features/unavailable-every-week/components/unavailable-every-week-list/unavailable-every-week-list';
import { AddUnavailableEveryWeekPageForm } from './add-unavailable-every-week-page-form/add-unavailable-every-week-page-form';
import { useAddUnavailableEveryWeekPage } from './use-add-unavailable-every-week-page';

interface UnavailableEveryWeekPhoneListProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekPhoneList({ venueId, staffMember }: UnavailableEveryWeekPhoneListProps) {
  const { t } = useTranslation();
  const add = useAddUnavailableEveryWeekPage({ venueId, staffMemberId: staffMember.id });

  return (
    <>
      <DialogBody>
        <p className="text-sm text-muted-foreground">
          {t('unavailableEveryWeek.explainer', { name: staffMember.name })}
        </p>
        <UnavailableEveryWeekList venueId={venueId} staffMember={staffMember} />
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
            <Button>{t('unavailableEveryWeek.add')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('unavailableEveryWeek.add')}</DialogTitle>
              <DialogDescription>{staffMember.name}</DialogDescription>
            </DialogHeader>
            <LeaveGuardContext value={add.leaveGuard}>
              <AddUnavailableEveryWeekPageForm isSaving={add.isSaving} onSave={add.save} />
            </LeaveGuardContext>
          </DialogContent>
        </Dialog>
      </DialogFooter>
    </>
  );
}
