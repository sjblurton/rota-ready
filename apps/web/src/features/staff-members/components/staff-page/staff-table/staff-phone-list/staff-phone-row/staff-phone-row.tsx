import type { StaffMember } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { Item } from '@/shadcn/components/ui/item';
import { StaffPhonePerson } from './staff-phone-person/staff-phone-person';
import { useStaffPhoneRow } from './use-staff-phone-row';

interface StaffPhoneRowProps {
  venueId: string;
  staffMember: StaffMember;
  focusList: () => void;
}

export function StaffPhoneRow({ venueId, staffMember, focusList }: StaffPhoneRowProps) {
  const { t } = useTranslation();
  const row = useStaffPhoneRow({ venueId, staffMember, focusList });

  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <Dialog open={row.isOpen} onOpenChange={row.setIsOpen}>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium wrap-anywhere">{staffMember.name}</span>
              <span className="text-sm wrap-anywhere text-muted-foreground">{row.rolesText}</span>
              <span className="text-sm text-muted-foreground">{row.hoursText}</span>
              {!row.unavailable.isNone && (
                <span className="w-fit rounded-sm bg-unavailable px-1 text-sm text-unavailable-foreground">
                  {t('staff.onPhone.unavailable', { dates: row.unavailable.text })}
                </span>
              )}
            </span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        </DialogTrigger>
        <DialogContent onCloseAutoFocus={row.focusListAfterArchiving}>
          <DialogHeader>
            <DialogTitle>{staffMember.name}</DialogTitle>
            <DialogDescription>{t('staff.onPhone.personDescription')}</DialogDescription>
          </DialogHeader>
          <StaffPhonePerson venueId={venueId} staffMember={staffMember} onArchived={row.closeAfterArchiving} />
        </DialogContent>
      </Dialog>
    </Item>
  );
}
