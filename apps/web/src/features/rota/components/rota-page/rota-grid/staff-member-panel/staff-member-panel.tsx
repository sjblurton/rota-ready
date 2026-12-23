import type { Shift, StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { SideSheet } from '@/components/side-sheet/side-sheet';
import { SideSheetBody } from '@/components/side-sheet-body/side-sheet-body';
import { SideSheetContent } from '@/components/side-sheet-content/side-sheet-content';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogFooter, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { SheetTrigger } from '@/shadcn/components/ui/sheet';
import { useStaffMemberPanel } from './use-staff-member-panel/use-staff-member-panel';
import { DaysWorkedSections } from './days-worked-sections/days-worked-sections';
import { PanelHeader } from './panel-header/panel-header';
import { PanelWeek } from './panel-week/panel-week';
import { StaffMemberNameButton } from './staff-member-name-button/staff-member-name-button';

interface StaffMemberPanelProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  isRemoved: boolean;
  canRemove: boolean;
  details?: ReactNode;
  onAddAnother?: (saved: Shift) => void;
}

export function StaffMemberPanel({
  rotaRef,
  staffMember,
  isRemoved,
  canRemove,
  details,
  onAddAnother,
}: StaffMemberPanelProps) {
  const { t } = useTranslation();
  const { isPhone, open, setOpen, triggerRef, moveFocusAfterClosing, closeBeforeRemoving } = useStaffMemberPanel({
    rotaRef,
    staffMemberId: staffMember.id,
  });

  if (!isPhone) {
    return (
      <SideSheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <StaffMemberNameButton
            ref={triggerRef}
            staffMemberName={staffMember.name}
            details={details}
            isRemoved={isRemoved}
          />
        </SheetTrigger>
        <SideSheetContent onCloseAutoFocus={moveFocusAfterClosing}>
          <PanelHeader rotaRef={rotaRef} staffMember={staffMember} />
          <SideSheetBody>
            <PanelWeek
              rotaRef={rotaRef}
              staffMember={staffMember}
              canRemove={canRemove}
              onAddAnother={onAddAnother}
              beforeRemoving={closeBeforeRemoving}
            />
            <DaysWorkedSections
              venueId={rotaRef.venueId}
              staffMemberId={staffMember.id}
              weekStart={rotaRef.weekStart}
            />
          </SideSheetBody>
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
        <PanelHeader rotaRef={rotaRef} staffMember={staffMember} />
        <DialogBody className="gap-6">
          <DaysWorkedSections venueId={rotaRef.venueId} staffMemberId={staffMember.id} weekStart={rotaRef.weekStart} />
          <PanelWeek
            rotaRef={rotaRef}
            staffMember={staffMember}
            canRemove={canRemove}
            onAddAnother={onAddAnother}
            beforeRemoving={closeBeforeRemoving}
          />
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button>{t('rota.staffPanel.back')}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
