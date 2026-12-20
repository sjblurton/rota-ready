import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ComputerWarningsSummary } from './computer-warnings-summary/computer-warnings-summary';
import { PhoneWarningsSummary } from './phone-warnings-summary/phone-warnings-summary';

export function WarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const isPhone = usePhoneLayout();
  return isPhone ? <PhoneWarningsSummary rotaRef={rotaRef} /> : <ComputerWarningsSummary rotaRef={rotaRef} />;
}
