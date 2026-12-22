import type { Shift, StaffMember } from '@rota-ready/shared';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';
import { DialogClose, DialogFooter } from '@/shadcn/components/ui/dialog';
import { RemoveFromRotaButton } from '../remove-from-rota-button/remove-from-rota-button';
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
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      onCloseAutoFocus={moveFocusAfterClosing}
      trigger={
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
      }
      title={staffMember.name}
      description={<PanelSummary rotaRef={rotaRef} staffMember={staffMember} />}
    >
      <div className="flex flex-col gap-6">
        <DaysWorkedSections venueId={rotaRef.venueId} staffMemberId={staffMember.id} weekStart={rotaRef.weekStart} />
        <WeekShifts rotaRef={rotaRef} staffMemberId={staffMember.id} onAddAnother={onAddAnother} />
        {canRemove && (
          <div className="flex">
            <RemoveFromRotaButton
              rotaRef={rotaRef}
              staffMember={staffMember}
              layout="phone"
              beforeRemoving={() => {
                const next = rememberWhereFocusGoes();
                setOpen(false);
                return next;
              }}
            />
          </div>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button>{t('rota.staffPanel.back')}</Button>
          </DialogClose>
        </DialogFooter>
      </div>
    </FormDialog>
  );
}
