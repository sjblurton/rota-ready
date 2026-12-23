import type { StaffMember } from '@rota-ready/shared';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { SheetDescription, SheetHeader, SheetTitle } from '@/shadcn/components/ui/sheet';
import { PanelSummary } from './panel-summary/panel-summary';

interface PanelHeaderProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
}

export function PanelHeader({ rotaRef, staffMember }: PanelHeaderProps) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return (
      <SheetHeader>
        <SheetTitle>{staffMember.name}</SheetTitle>
        <SheetDescription className="break-words">
          <PanelSummary rotaRef={rotaRef} staffMember={staffMember} />
        </SheetDescription>
      </SheetHeader>
    );
  }
  return (
    <DialogHeader>
      <DialogTitle>{staffMember.name}</DialogTitle>
      <DialogDescription className="break-words">
        <PanelSummary rotaRef={rotaRef} staffMember={staffMember} />
      </DialogDescription>
    </DialogHeader>
  );
}
