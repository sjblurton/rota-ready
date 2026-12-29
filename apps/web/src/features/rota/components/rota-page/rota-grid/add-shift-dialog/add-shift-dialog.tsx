import { type StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftFormDialog } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form-dialog';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { PhoneAddShiftTrigger } from './phone-add-shift-trigger/phone-add-shift-trigger';
import { useAddShiftDialog } from './use-add-shift-dialog/use-add-shift-dialog';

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
  const { open, setOpen, addButtonRef, label } = useAddShiftDialog({ staffMember, day, phone });

  const trigger = phone ? (
    <PhoneAddShiftTrigger ref={addButtonRef} label={label} rotaDay={phone.rotaDay} unavailable={phone.unavailable} />
  ) : (
    <Button
      ref={addButtonRef}
      variant="ghost"
      size="sm"
      className="h-auto min-h-8 w-full flex-1 text-muted-foreground/60 hover:text-foreground"
      aria-label={label}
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
