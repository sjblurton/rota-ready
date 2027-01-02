import type { StaffLinkShift } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useSetCoverRequest } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

interface CanWorkItButtonProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  buttonRef: Ref<HTMLButtonElement>;
  onAnswered: () => void;
}

export function CanWorkItButton({ token, shift, day, buttonRef, onAnswered }: CanWorkItButtonProps) {
  const { t } = useTranslation();
  const takeBack = useSetCoverRequest(token, shift, {
    onAnswered,
    onShiftRemoved: () => toast(t('errors.shiftRemoved')),
  });

  return (
    <FullSizeButton
      ref={buttonRef}
      size="sm"
      disabled={takeBack.isPending}
      aria-label={t('staffLink.page.canWorkItLabel', { day })}
      onClick={() => takeBack.mutate({ asking: false })}
    >
      {t('staffLink.page.canWorkIt')}
    </FullSizeButton>
  );
}
