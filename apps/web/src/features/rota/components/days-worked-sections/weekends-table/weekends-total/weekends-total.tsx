import { weekendDayStateSchema, type DaysWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function WeekendsTotal({ weekends }: { weekends: DaysWorked['weekends'] }) {
  const { t } = useTranslation();
  return <p className="text-sm text-muted-foreground">{message()}</p>;

  function message() {
    const { worked, planned, not_on_rota } = weekendDayStateSchema.enum;
    const days = weekends.flatMap(({ saturday, sunday }) => [saturday, sunday]);
    const recorded = days.filter((state) => state !== not_on_rota).length;
    if (recorded === 0) {
      return t('rota.staffPanel.weekends.notOnRota');
    }
    const counts = { worked: days.filter((state) => state === worked || state === planned).length, recorded };
    const hasDraft = weekends.some(({ isDraft }) => isDraft);
    if (days.includes(planned)) {
      return t(hasDraft ? 'rota.staffPanel.weekends.plannedDraft' : 'rota.staffPanel.weekends.planned', counts);
    }
    return t(hasDraft ? 'rota.staffPanel.weekends.workedDraft' : 'rota.staffPanel.weekends.worked', counts);
  }
}
