import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useOtherDepartmentHours } from './use-other-department-hours';

type OtherDepartmentHoursProps = {
  rotaRef: RotaRef;
  staffMemberId: string;
};

export function OtherDepartmentHours({ rotaRef, staffMemberId }: OtherDepartmentHoursProps) {
  const sentence = useOtherDepartmentHours({ rotaRef, staffMemberId });
  return sentence && <p className="text-sm text-muted-foreground">{sentence}</p>;
}
