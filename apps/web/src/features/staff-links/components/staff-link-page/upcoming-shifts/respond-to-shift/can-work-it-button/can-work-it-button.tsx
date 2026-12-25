import type { StaffLinkShift } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useSetCoverRequest } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface CanWorkItButtonProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  buttonRef: Ref<HTMLButtonElement>;
  onAnswered: () => void;
}

export function CanWorkItButton({ token, shift, day, buttonRef, onAnswered }: CanWorkItButtonProps) {
  const { t } = useTranslation();
  const takeBack = useSetCoverRequest(token, shift, { onAnswered });

  return (
    <Button
      ref={buttonRef}
      size="sm"
      className="max-lg:min-h-11"
      disabled={takeBack.isPending}
      aria-label={t('staffLink.page.canWorkItLabel', { day })}
      onClick={() => takeBack.mutate({ asking: false })}
    >
      {t('staffLink.page.canWorkIt')}
    </Button>
  );
}
