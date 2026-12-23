import type { Shift, StaffMember } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PrototypeDialog } from '@/features/rota/components/rota-page/rota-grid/prototype-dialog/prototype-dialog';
import { usePrototypeVariant } from '@/features/rota/components/rota-page/use-prototype-variant/use-prototype-variant';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { PanelRemoveFromRotaButton } from './panel-remove-from-rota-button/panel-remove-from-rota-button';
import { useStaffMemberPanel } from './use-staff-member-panel/use-staff-member-panel';
import { DaysWorkedSections } from './days-worked-sections/days-worked-sections';
import { PanelSummary } from './panel-summary/panel-summary';
import { WeekShifts } from './week-shifts/week-shifts';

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
  const { isPhone, descriptionId, open, setOpen, triggerRef, moveFocusAfterClosing, closeBeforeRemoving } =
    useStaffMemberPanel();
  const { variant } = usePrototypeVariant();
  const trigger = (
    <Button
      id={rotaRowNameId(staffMember.id)}
      variant={details ? 'ghost' : 'link'}
      className={cn(
        'h-auto min-h-0 p-0 text-left font-[inherit] whitespace-normal',
        details
          ? 'min-h-11 w-full min-w-0 items-start justify-start rounded-md p-1'
          : 'text-inherit underline decoration-dotted underline-offset-4',
        !details && isPhone && 'min-h-11',
        !details && isRemoved && 'text-muted-foreground line-through',
      )}
      ref={triggerRef}
      {...(details
        ? { 'aria-describedby': descriptionId }
        : { 'aria-label': t('rota.staffPanel.open', { name: staffMember.name }) })}
    >
      {details ?? staffMember.name}
      {details && (
        <span id={descriptionId} hidden>
          {t('rota.staffPanel.opensDescription')}
        </span>
      )}
    </Button>
  );
  const description = <PanelSummary rotaRef={rotaRef} staffMember={staffMember} />;
  const history = (
    <DaysWorkedSections venueId={rotaRef.venueId} staffMemberId={staffMember.id} weekStart={rotaRef.weekStart} />
  );
  const week = (
    <div className="flex flex-col gap-6">
      <WeekShifts rotaRef={rotaRef} staffMemberId={staffMember.id} onAddAnother={onAddAnother} />
      {canRemove && (
        <div className="flex">
          <PanelRemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} beforeRemoving={closeBeforeRemoving} />
        </div>
      )}
    </div>
  );
  if (!isPhone) {
    return (
      <PrototypeDialog
        variant={variant}
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title={staffMember.name}
        description={description}
        onCloseAutoFocus={moveFocusAfterClosing}
      >
        {variant === 'A' && (
          <div className="grid grid-cols-2 items-start gap-8">
            {week}
            <div className="flex flex-col gap-6 border-l pl-8">{history}</div>
          </div>
        )}
        {variant === 'B' && (
          <div className="flex flex-col gap-6">
            {week}
            {history}
          </div>
        )}
        {variant === 'C' && (
          <div className="grid grid-cols-3 items-start gap-10">
            {week}
            {history}
          </div>
        )}
      </PrototypeDialog>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent onCloseAutoFocus={moveFocusAfterClosing}>
        <DialogHeader>
          <DialogTitle>{staffMember.name}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-6">
            {history}
            {week}
          </div>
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
