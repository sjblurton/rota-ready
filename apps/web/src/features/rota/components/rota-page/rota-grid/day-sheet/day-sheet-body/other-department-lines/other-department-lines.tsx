import { useTranslation } from 'react-i18next';
import { ItemDescription } from '@/components/item-description/item-description';
import type { DayPerson } from '../../day-people/day-people';

export function OtherDepartmentLines({ elsewhere }: Pick<DayPerson, 'elsewhere'>) {
  const { t } = useTranslation();
  return elsewhere.map(({ shift: { department, startsAt }, times }) => (
    <ItemDescription key={startsAt} look="full">
      {t('rota.daySheet.workingElsewhere', { department, times })}
    </ItemDescription>
  ));
}
