import { rotaStatus, type RotaView } from '@rota-ready/shared';
import { RotaDayKey } from '@/features/rota/components/rota-day-key/rota-day-key';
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

  return (
    <div className="flex flex-col gap-4">
      {rota.staff.length > 0 && <RotaDayKey shouldShowUnavailable={false} />}
      <ViewerPhoneGrid rota={rota} days={days} timeZone={timeZone} />
    </div>
  );
}
