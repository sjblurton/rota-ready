import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useUnavailableDayLabel } from '../../../unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '../../../unavailable-on-rota/unavailable-on-rota';

export function UnavailableDayLine({ unavailable }: { unavailable: UnavailableDay }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const unavailableLabel = useUnavailableDayLabel();
  const label = isPhone && unavailable.allDay ? t('rota.daySheet.unavailableAllDay') : unavailableLabel(unavailable);
  return <p className="text-sm text-unavailable-foreground">{label}</p>;
}
