import { useTranslation } from 'react-i18next';

const WEEKEND_DAYS_COUNTED = 8;

type WeekendsTotalProps = { worked: number; recorded: number };

export function WeekendsTotal({ worked, recorded }: WeekendsTotalProps) {
  const { t } = useTranslation();
  return <p className="text-sm text-muted-foreground">{message()}</p>;

  function message() {
    if (recorded === 0) {
      return t('rota.staffPanel.weekends.noRecord');
    }
    if (recorded === WEEKEND_DAYS_COUNTED) {
      return t('rota.staffPanel.weekends.total', { worked });
    }
    return t('rota.staffPanel.weekends.totalOnRecord', { worked, recorded });
  }
}
