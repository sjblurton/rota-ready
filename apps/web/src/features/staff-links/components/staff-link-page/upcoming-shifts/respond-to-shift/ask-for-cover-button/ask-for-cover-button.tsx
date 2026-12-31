import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

interface AskForCoverButtonProps {
  day: string;
  buttonRef: Ref<HTMLButtonElement>;
  onAsk: (button: HTMLButtonElement) => void;
}

export function AskForCoverButton({ day, buttonRef, onAsk }: AskForCoverButtonProps) {
  const { t } = useTranslation();

  return (
    <FullSizeButton
      ref={buttonRef}
      variant="outline"
      size="sm"
      aria-haspopup="dialog"
      aria-label={t('staffLink.page.askForCoverLabel', { day })}
      onClick={(event) => onAsk(event.currentTarget)}
    >
      {t('staffLink.page.askForCover')}
    </FullSizeButton>
  );
}
