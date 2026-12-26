import type { StaffMember } from '@rota-ready/shared';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import type { StaffMemberSection } from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { StaffPersonForm } from './staff-person-form/staff-person-form';
import { useStaffPersonLine } from './use-staff-person-line';

interface StaffPersonLineProps {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
}

export function StaffPersonLine({ venueId, staffMember, section }: StaffPersonLineProps) {
  const line = useStaffPersonLine({ venueId, staffMember, section });

  return (
    <Item role="listitem" layout="page-row">
      <Dialog open={line.isOpen} onOpenChange={line.changeOpen}>
        <DialogTrigger asChild>
          <PageRowButton heading={line.heading} summary={line.summary} />
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{line.heading}</DialogTitle>
            <DialogDescription>{staffMember.name}</DialogDescription>
          </DialogHeader>
          <LeaveGuardContext value={line.leaveGuard}>
            <StaffPersonForm venueId={venueId} staffMember={staffMember} section={section} onDone={line.close} />
          </LeaveGuardContext>
        </DialogContent>
      </Dialog>
    </Item>
  );
}
