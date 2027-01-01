import { rotaStatus, type RotaView } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { ViewerPhoneGrid } from './viewer-phone-grid/viewer-phone-grid';

interface PhoneViewerRotaProps {
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
}

export function PhoneViewerRota({ rota, days, timeZone }: PhoneViewerRotaProps) {
  if (rota.status !== rotaStatus.published) {
    return null;
  }

  return <ViewerPhoneGrid rota={rota} days={days} timeZone={timeZone} />;
}
