import type { StaffMember } from '@rota-ready/shared';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { PhoneRowRoles } from './phone-row-roles/phone-row-roles';
import { StaffPhonePerson } from './staff-phone-person/staff-phone-person';
import { useStaffPhoneRow } from './use-staff-phone-row';

interface StaffPhoneRowProps {
  venueId: string;
  departmentId: string;
  staffMember: StaffMember;
  focusList: () => void;
}

export function StaffPhoneRow({ venueId, departmentId, staffMember, focusList }: StaffPhoneRowProps) {
  const row = useStaffPhoneRow({ venueId, staffMember, focusList });

  return (
    <Item role="listitem" layout="page-row">
      <Dialog open={row.isOpen} onOpenChange={row.setIsOpen}>
        <DialogTrigger asChild>
          <PageRowButton
            heading={staffMember.name}
            summary={
              <>
                <PhoneRowRoles venueId={venueId} departmentId={departmentId} staffMember={staffMember} />
                <span className="block">{row.hoursText}</span>
                {row.unavailableText && (
                  <span className="block text-unavailable-foreground">{row.unavailableText}</span>
                )}
              </>
            }
          />
        </DialogTrigger>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={row.focusListAfterArchiving}>
          <DialogHeader>
            <DialogTitle>{staffMember.name}</DialogTitle>
          </DialogHeader>
          <StaffPhonePerson venueId={venueId} staffMember={staffMember} onArchived={row.closeAfterArchiving} />
        </DialogContent>
      </Dialog>
    </Item>
  );
}
