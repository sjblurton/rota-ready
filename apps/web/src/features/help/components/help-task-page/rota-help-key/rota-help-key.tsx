import { useTranslation } from 'react-i18next';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { ShiftMarkKey } from '@/features/rota/components/shift-mark-key/shift-mark-key';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function RotaHelpKey() {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  if (!isPhone) {
    return null;
  }
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('rota.dayKey.label')}</h2>
      <DayKeyList shouldShowUnavailable />
      <ShiftMarkKey shownTo="owner" />
    </section>
  );
}
