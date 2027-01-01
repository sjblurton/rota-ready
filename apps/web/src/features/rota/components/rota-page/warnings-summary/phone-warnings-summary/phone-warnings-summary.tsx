import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { PhoneWarningsLine } from './phone-warnings-line/phone-warnings-line';

export function PhoneWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const warnings = useWarningLines(rotaRef);
  return (
    <div role="status" className="-mx-(--page-gutter) empty:-mb-2">
      {warnings.all.length > 0 && <PhoneWarningsLine warnings={warnings} />}
    </div>
  );
}
