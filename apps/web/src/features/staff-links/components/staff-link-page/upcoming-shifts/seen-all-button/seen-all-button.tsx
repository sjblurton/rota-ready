import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

interface SeenAllButtonProps {
  count: number;
  isBusy: boolean;
  isMarking: boolean;
  onSeenAll: () => void;
}

export function SeenAllButton({ count, isBusy, isMarking, onSeenAll }: SeenAllButtonProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2">
      <FullSizeButton
        size="lg"
        className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        aria-disabled={isBusy}
        aria-describedby="seen-all-count"
        onClick={onSeenAll}
      >
        {isMarking ? t('staffLink.page.markingSeen') : t('staffLink.page.seenAll')}
      </FullSizeButton>
      <p id="seen-all-count" className="text-center text-sm text-muted-foreground">
        {t('staffLink.page.newOrChanged', { count })}
      </p>
    </div>
  );
}
