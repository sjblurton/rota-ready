import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useOtherWarningLines } from './use-other-warning-lines';
import { useRestWarningLines } from './use-rest-warning-lines';

export type { WarningLine } from './warning-line';

export function useWarningLines(rotaRef: RotaRef) {
  const rest = useRestWarningLines(rotaRef);
  const other = useOtherWarningLines(rotaRef);
  return { rest, other, all: [...rest, ...other] };
}
