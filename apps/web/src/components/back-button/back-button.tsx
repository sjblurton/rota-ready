import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

export function BackButton() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <FullSizeButton variant="outline" className="self-start" onClick={() => router.history.back()}>
      {t('privacy.back')}
    </FullSizeButton>
  );
}
