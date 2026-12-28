import type { StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { SideSheet } from '@/components/side-sheet/side-sheet';
import { SideSheetContent } from '@/components/side-sheet-content/side-sheet-content';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { SheetTrigger } from '@/shadcn/components/ui/sheet';
import { useStaffMemberPanel } from './use-staff-member-panel/use-staff-member-panel';
import { DaysWorkedSections } from './days-worked-sections/days-worked-sections';
import { PanelBody } from '@/features/rota/components/panel-body/panel-body';
import { PanelStaffLink } from './panel-staff-link/panel-staff-link';
import { PanelWeek } from './panel-week/panel-week';
import { StaffMemberNameButton } from './staff-member-name-button/staff-member-name-button';
import { StaffMemberPanelHeader } from './staff-member-panel-header/staff-member-panel-header';

interface StaffMemberPanelProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  isRemoved: boolean;
  canRemove: boolean;
  details?: ReactNode;
}

export function StaffMemberPanel({ rotaRef, staffMember, isRemoved, canRemove, details }: StaffMemberPanelProps) {
  const { isPhone, sheetId, open, setOpen, triggerRef, moveFocusAfterClosing, closeBeforeRemoving } =
    useStaffMemberPanel({
      rotaRef,
      staffMemberId: staffMember.id,
    });

  if (!isPhone) {
    return (
      <SideSheet sheetId={sheetId} open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <StaffMemberNameButton
            ref={triggerRef}
            staffMemberName={staffMember.name}
            details={details}
            isRemoved={isRemoved}
          />
        </SheetTrigger>
        <SideSheetContent onCloseAutoFocus={moveFocusAfterClosing}>
          <StaffMemberPanelHeader rotaRef={rotaRef} staffMember={staffMember} />
          <PanelBody>
            <PanelStaffLink venueId={rotaRef.venueId} staffMember={staffMember} />
            <PanelWeek
              rotaRef={rotaRef}
              staffMember={staffMember}
              canRemove={canRemove}
              beforeRemoving={closeBeforeRemoving}
            />
            <DaysWorkedSections
              venueId={rotaRef.venueId}
              staffMemberId={staffMember.id}
              weekStart={rotaRef.weekStart}
            />
          </PanelBody>
        </SideSheetContent>
      </SideSheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <StaffMemberNameButton
          ref={triggerRef}
          staffMemberName={staffMember.name}
          details={details}
          isRemoved={isRemoved}
        />
      </DialogTrigger>
      <DialogContent onCloseAutoFocus={moveFocusAfterClosing}>
        <StaffMemberPanelHeader rotaRef={rotaRef} staffMember={staffMember} />
        <PanelBody>
          <PanelStaffLink venueId={rotaRef.venueId} staffMember={staffMember} />
          <DaysWorkedSections venueId={rotaRef.venueId} staffMemberId={staffMember.id} weekStart={rotaRef.weekStart} />
          <PanelWeek
            rotaRef={rotaRef}
            staffMember={staffMember}
            canRemove={canRemove}
            beforeRemoving={closeBeforeRemoving}
          />
        </PanelBody>
      </DialogContent>
    </Dialog>
  );
}
