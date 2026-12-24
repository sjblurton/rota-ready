import { rotaSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { Button } from '@/shadcn/components/ui/button';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useCopyLastWeek } from './copy-last-week-mutation/copy-last-week-mutation';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface CopyLastWeekButtonProps {
  rotaRef: RotaRef;
}

export function CopyLastWeekButton({ rotaRef }: CopyLastWeekButtonProps) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const copyLastWeek = useCopyLastWeek(rotaRef);
  const isPhone = usePhoneLayout();

  if (rota.status !== rotaSchema.shape.status.enum.draft || rota.shifts.length > 0) {
    return null;
  }

  return (
    <>
      <Button size="sm" variant="outline" disabled={copyLastWeek.isPending} onClick={() => copyLastWeek.mutate()}>
        {t('rota.copyLastWeek.button')}
      </Button>
      {!isPhone && <HelpLink task="copy-last-week" />}
    </>
  );
}
