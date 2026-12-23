import type { StaffMember } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';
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
    <Dialog open={line.isOpen} onOpenChange={line.changeOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">{line.heading}</span>
            <span className="text-sm wrap-anywhere text-muted-foreground">{line.summary}</span>
          </span>
          <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{line.heading}</DialogTitle>
          <DialogDescription className="break-words">{staffMember.name}</DialogDescription>
        </DialogHeader>
        <LeaveGuardContext value={line.leaveGuard}>
          <StaffPersonForm venueId={venueId} staffMember={staffMember} section={section} onDone={line.close} />
        </LeaveGuardContext>
      </DialogContent>
    </Dialog>
  );
}
