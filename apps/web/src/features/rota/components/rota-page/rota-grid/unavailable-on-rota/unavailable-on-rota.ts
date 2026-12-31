import {
  unavailableOfStaffMember,
  unavailableOn,
  type UnavailableDate,
  type UnavailableEveryWeek,
  type UnavailableOnDay,
} from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export type UnavailableDay = UnavailableOnDay<UnavailableDate, UnavailableEveryWeek>;

type StaffMemberDate = { staffMemberId: string; localDate: string };

export function useUnavailableOnRota(rotaRef: RotaRef) {
  const { unavailable } = useRotaWeek(rotaRef);
  return ({ staffMemberId, localDate }: StaffMemberDate): UnavailableDay | null =>
    unavailableOn(localDate, unavailableOfStaffMember(staffMemberId, unavailable));
}
