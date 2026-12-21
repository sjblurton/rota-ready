import type { StaffMember } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';
import { StaffPhonePerson } from './staff-phone-person/staff-phone-person';

interface StaffPhoneRowProps {
  venueId: string;
  staffMember: StaffMember;
  focusList: () => void;
}

export function StaffPhoneRow({ venueId, staffMember, focusList }: StaffPhoneRowProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const archived = useRef(false);
  const rolesText = useStaffMemberRolesText(venueId, staffMember);
  const hoursText = useStaffMemberHoursText(staffMember).text;
  const unavailable = useUnavailableDatesSummaryText(venueId, staffMember);

  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        fullScreenUntil="lg"
        onCloseAutoFocus={(event) => {
          if (!archived.current) {
            return;
          }
          event.preventDefault();
          focusList();
        }}
        trigger={
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium wrap-anywhere">{staffMember.name}</span>
              <span className="text-sm wrap-anywhere text-muted-foreground">{rolesText}</span>
              <span className="text-sm text-muted-foreground">{hoursText}</span>
              {!unavailable.isNone && (
                <span className="w-fit rounded-sm bg-unavailable px-1 text-sm text-unavailable-foreground">
                  {t('staff.onPhone.unavailable', { dates: unavailable.text })}
                </span>
              )}
            </span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        }
        title={staffMember.name}
        description={t('staff.onPhone.personDescription')}
      >
        <StaffPhonePerson
          venueId={venueId}
          staffMember={staffMember}
          onArchived={() => {
            archived.current = true;
            setOpen(false);
          }}
        />
      </FormDialog>
    </Item>
  );
}
