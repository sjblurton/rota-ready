import { useUnavailableDayLabel } from '../../../unavailable-day-label/unavailable-day-label';
import type { UnavailableDay } from '../../../unavailable-on-rota/unavailable-on-rota';

export function UnavailableDayLine({ unavailable }: { unavailable: UnavailableDay }) {
  const unavailableLabel = useUnavailableDayLabel();
  return <p className="text-sm text-unavailable-foreground">{unavailableLabel(unavailable)}</p>;
}
