import type { Shift, StaffMember } from '@rota-ready/shared';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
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
import { useFocusAfterRemoval } from './use-focus-after-removal/use-focus-after-removal';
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
  const isPhone = usePhoneLayout();
  const [open, setOpen] = useState(false);
  const { triggerRef, rememberWhereFocusGoes, moveFocusAfterClosing } = useFocusAfterRemoval();
  const descriptionId = useId();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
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
      </DialogTrigger>
      <DialogContent onCloseAutoFocus={moveFocusAfterClosing}>
        <DialogHeader>
          <DialogTitle>{staffMember.name}</DialogTitle>
          <DialogDescription className="break-words">
            <PanelSummary rotaRef={rotaRef} staffMember={staffMember} />
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-6">
            <DaysWorkedSections
              venueId={rotaRef.venueId}
              staffMemberId={staffMember.id}
              weekStart={rotaRef.weekStart}
            />
            <WeekShifts rotaRef={rotaRef} staffMemberId={staffMember.id} onAddAnother={onAddAnother} />
            {canRemove && (
              <div className="flex">
                <PanelRemoveFromRotaButton
                  rotaRef={rotaRef}
                  staffMember={staffMember}
                  beforeRemoving={() => {
                    const next = rememberWhereFocusGoes();
                    setOpen(false);
                    return next;
                  }}
                />
              </div>
            )}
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
