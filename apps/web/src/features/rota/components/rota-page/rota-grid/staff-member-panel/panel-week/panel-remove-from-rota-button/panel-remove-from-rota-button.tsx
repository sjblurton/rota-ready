import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRemoveFromRota } from '../../../use-remove-from-rota/use-remove-from-rota';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';

interface PanelRemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  beforeRemoving: () => HTMLElement | null;
}

export function PanelRemoveFromRotaButton({ rotaRef, staffMember, beforeRemoving }: PanelRemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { onClick, isPending, popup } = useRemoveFromRota(rotaRef, staffMember, beforeRemoving);

  return (
    <Button
      type="button"
      variant="destructive"
      className="h-[50px] w-full shrink-0 bg-destructive bg-clip-border text-base font-semibold text-white hover:bg-destructive/90"
      aria-haspopup={popup}
      disabled={isPending}
      onClick={onClick}
    >
      {t('rota.removeRow.fromThisWeek')}
    </Button>
  );
}
