import { weekendDayStateSchema, type DepartmentDaysWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function WeekendsTotal({ weekends }: { weekends: DepartmentDaysWorked['weekends'] }) {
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
    const hasCountedDraft = weekends.some(
      ({ isDraft, saturday, sunday }) => isDraft && (saturday !== not_on_rota || sunday !== not_on_rota),
    );
    if (days.includes(planned)) {
      return t(hasCountedDraft ? 'rota.staffPanel.weekends.plannedDraft' : 'rota.staffPanel.weekends.planned', counts);
    }
    return t(hasCountedDraft ? 'rota.staffPanel.weekends.workedDraft' : 'rota.staffPanel.weekends.worked', counts);
  }
}
