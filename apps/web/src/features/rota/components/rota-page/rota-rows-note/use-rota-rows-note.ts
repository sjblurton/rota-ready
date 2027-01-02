import { useTranslation } from 'react-i18next';
import {
  hasGridRows,
  useRotaWeek,
  useShownRota,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

type UseRotaRowsNoteArguments = { rotaRef: RotaRef; noRows: string };

export function useRotaRowsNote({ rotaRef, noRows }: UseRotaRowsNoteArguments) {
  const { t } = useTranslation();
  const rota = useShownRota(rotaRef);
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { staffMembers } = useRotaWeek(rotaRef);

  if (hasGridRows(rota)) {
    return null;
  }
  if (staffMembers.length === 0) {
    return t(isManager ? 'rota.noStaffAsManager' : 'rota.noStaff');
  }
  return noRows;
}
