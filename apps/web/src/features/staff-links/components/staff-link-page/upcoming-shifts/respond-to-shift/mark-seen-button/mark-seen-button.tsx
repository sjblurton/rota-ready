import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useRespondToShift } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface MarkSeenButtonProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
}

export function MarkSeenButton({ token, shift, day }: MarkSeenButtonProps) {
  const { t } = useTranslation();
  const markSeen = useRespondToShift(token, shift);

  return (
    <Button
      size="sm"
      disabled={markSeen.isPending}
      aria-label={t('staffLink.page.markSeenLabel', { day })}
      onClick={() => markSeen.mutate({ response: shiftResponse.confirmed })}
    >
      {t('staffLink.page.markSeen')}
    </Button>
  );
}
