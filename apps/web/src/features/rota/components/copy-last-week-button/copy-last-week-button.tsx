import { rotaSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCopyLastWeek } from '@/features/rota/queries/copy-last-week-mutation/copy-last-week-mutation';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface CopyLastWeekButtonProps {
  rotaRef: RotaRef;
}

export function CopyLastWeekButton({ rotaRef }: CopyLastWeekButtonProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const copyLastWeek = useCopyLastWeek(rotaRef);

  if (rota.status !== rotaSchema.shape.status.enum.draft || rota.shifts.length > 0) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={copyLastWeek.isPending}
      onClick={() => copyLastWeek.mutate()}
    >
      {t('rota.copyLastWeek.button')}
    </Button>
  );
}
