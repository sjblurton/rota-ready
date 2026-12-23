import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRemoveFromRota } from '../../use-remove-from-rota/use-remove-from-rota';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';

interface ComputerRemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
}

export function ComputerRemoveFromRotaButton({ rotaRef, staffMember }: ComputerRemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { onClick, isPending, popup } = useRemoveFromRota(rotaRef, staffMember);

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="-ml-2"
      aria-label={t('rota.removeRow.label', { name: staffMember.name })}
      aria-haspopup={popup}
      disabled={isPending}
      onClick={onClick}
    >
      {t('rota.removeRow.button')}
    </Button>
  );
}
