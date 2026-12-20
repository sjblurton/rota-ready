import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ComputerRotaGrid } from './computer-rota-grid/computer-rota-grid';
import { PhoneRotaGrid } from './phone-rota-grid/phone-rota-grid';

interface RotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function RotaGrid({ rotaRef, today }: RotaGridProps) {
  const isPhone = usePhoneLayout();
  return isPhone ? (
    <PhoneRotaGrid rotaRef={rotaRef} today={today} />
  ) : (
    <ComputerRotaGrid rotaRef={rotaRef} today={today} />
  );
}
