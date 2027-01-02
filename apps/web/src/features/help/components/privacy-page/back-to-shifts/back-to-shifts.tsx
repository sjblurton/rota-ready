import { useRouter, useRouterState } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

export function BackToShifts() {
  const { t } = useTranslation();
  const router = useRouter();
  const isFromStaffPage = useRouterState({ select: (state) => state.location.state.fromStaffPage });

  if (!isFromStaffPage) {
    return null;
  }

  return (
    <FullSizeButton variant="outline" className="self-start" onClick={() => router.history.back()}>
      {t('staffLink.wholeRota.back')}
    </FullSizeButton>
  );
}
