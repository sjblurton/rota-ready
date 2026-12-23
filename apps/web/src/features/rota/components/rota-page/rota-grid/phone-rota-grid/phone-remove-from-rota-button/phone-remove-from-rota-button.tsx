import type { StaffMember } from '@rota-ready/shared';
import { UserMinusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRemoveFromRota } from '../../use-remove-from-rota/use-remove-from-rota';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';

interface PhoneRemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
}

export function PhoneRemoveFromRotaButton({ rotaRef, staffMember }: PhoneRemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { onClick, isPending, popup } = useRemoveFromRota(rotaRef, staffMember);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-11 shrink-0"
      aria-label={t('rota.removeRow.fromWeek', { name: staffMember.name })}
      aria-haspopup={popup}
      disabled={isPending}
      onClick={onClick}
    >
      <UserMinusIcon aria-hidden="true" className="size-5" />
    </Button>
  );
}
