import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';

interface AskForCoverButtonProps {
  day: string;
  buttonRef: Ref<HTMLButtonElement>;
  onAsk: (button: HTMLButtonElement) => void;
}

export function AskForCoverButton({ day, buttonRef, onAsk }: AskForCoverButtonProps) {
  const { t } = useTranslation();

  return (
    <Button
      ref={buttonRef}
      variant="outline"
      size="sm"
      className="max-lg:min-h-11"
      aria-haspopup="dialog"
      aria-label={t('staffLink.page.askForCoverLabel', { day })}
      onClick={(event) => onAsk(event.currentTarget)}
    >
      {t('staffLink.page.askForCover')}
    </Button>
  );
}
