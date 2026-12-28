import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { Button } from '@/shadcn/components/ui/button';
import { canCopyLastWeek } from '@/features/rota/components/rota-page/can-copy-last-week/can-copy-last-week';
import { useCopyLastWeek } from '@/features/rota/components/rota-page/copy-last-week-mutation/copy-last-week-mutation';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface CopyLastWeekButtonProps {
  rotaRef: RotaRef;
}

export function CopyLastWeekButton({ rotaRef }: CopyLastWeekButtonProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const copyLastWeek = useCopyLastWeek(rotaRef);

  if (!canCopyLastWeek(rota)) {
    return null;
  }

  return (
    <>
      <IgnoreClicksWhileLeaving>
        <Button
          size="sm"
          variant="outline"
          disabled={copyLastWeek.isPending}
          onClick={(event) => copyLastWeek.copy(event.currentTarget)}
        >
          {t('rota.copyLastWeek.button')}
        </Button>
      </IgnoreClicksWhileLeaving>
      <HelpLink task="copy-last-week" />
    </>
  );
}
