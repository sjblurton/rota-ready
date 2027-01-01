import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { ItemDescription } from '@/components/item-description/item-description';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';

type RemovedShiftLineProps = { name: string; times: string };

export function RemovedShiftLine({ name, times }: RemovedShiftLineProps) {
  const { t } = useTranslation();
  return (
    <>
      <ItemDescription>
        <s>{times}</s>
      </ItemDescription>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Badge variant="secondary">{t('rota.removed')}</Badge>
        <ShiftMarkList
          look="row"
          label={t('rota.daySheet.marksLabel', { name, times })}
          marks={[{ mark: 'changed', words: t('rota.phone.notSent') }]}
        />
      </div>
    </>
  );
}
