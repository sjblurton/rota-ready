import { formatLocalDate, type StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { cellAddButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftFormDialog } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form-dialog';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { PhoneAddShiftTrigger } from './phone-add-shift-trigger/phone-add-shift-trigger';

interface AddShiftDialogProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  phone?: {
    rotaDay: RotaDay;
    unavailable: UnavailableDay | null;
    open: boolean;
    onOpenChange: (isOpen: boolean) => void;
    triggerHidden: boolean;
  };
}

export function AddShiftDialog({ rotaRef, staffMember, day, phone }: AddShiftDialogProps) {
  const { t } = useTranslation();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = phone?.open ?? ownOpen;
  const setOpen = phone?.onOpenChange ?? setOwnOpen;
  const focusTargets = useRotaFocusTargets();
  const addButtonRef = focusTargets.register(cellAddButtonId({ staffMemberId: staffMember.id, day }));
  const where = { name: staffMember.name, day: formatLocalDate(day) };

  const trigger = phone ? (
    <PhoneAddShiftTrigger
      ref={addButtonRef}
      label={t('rota.addShift.label', where)}
      rotaDay={phone.rotaDay}
      unavailable={phone.unavailable}
    />
  ) : (
    <Button
      ref={addButtonRef}
      variant="ghost"
      size="sm"
      className="h-auto min-h-8 w-full flex-1 text-muted-foreground/60 hover:text-foreground"
      aria-label={t('rota.addShift.label', where)}
    >
      <Plus aria-hidden="true" />
    </Button>
  );

  return (
    <AddShiftFormDialog
      rotaRef={rotaRef}
      staffMember={staffMember}
      day={day}
      open={open}
      onOpenChange={setOpen}
      {...(phone?.triggerHidden ? {} : { trigger })}
    />
  );
}
