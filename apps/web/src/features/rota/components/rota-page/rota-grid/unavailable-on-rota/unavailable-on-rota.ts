import {
  unavailableOfStaffMember,
  unavailableOn,
  type UnavailableDate,
  type UnavailableEveryWeek,
  type UnavailableOnDay,
} from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export type UnavailableDay = UnavailableOnDay<UnavailableDate, UnavailableEveryWeek>;

export function useUnavailableOnRota(rotaRef: RotaRef) {
  const { unavailable } = useRotaWeek(rotaRef);
  return (staffMemberId: string, localDate: string): UnavailableDay | null =>
    unavailableOn(localDate, unavailableOfStaffMember(staffMemberId, unavailable));
}

export function unavailableDayCellClassName(unavailable: UnavailableDay | null) {
  if (!unavailable) return null;
  return unavailable.allDay ? 'day-unavailable' : 'day-unavailable-part';
}
