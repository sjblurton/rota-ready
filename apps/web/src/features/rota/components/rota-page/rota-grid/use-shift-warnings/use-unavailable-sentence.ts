import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/unavailable-clash-text/unavailable-clash-text';

export function useUnavailableSentence(rotaRef: RotaRef, shift: Shift): string | null {
  const { t } = useTranslation();
  const { knownStaffMembers: staffMembers, unavailableWarnings } = useRotaWeek(rotaRef);
  const clashText = useUnavailableClashText();
  const warning = unavailableWarnings.find(({ shiftId }) => shiftId === shift.id);
  if (!warning) {
    return null;
  }
  return t('rota.unavailableWarning.shift', {
    name: staffMembers.find(({ id }) => id === shift.staffMemberId)?.name ?? '',
    when: clashText(warning.clashes),
  });
}
