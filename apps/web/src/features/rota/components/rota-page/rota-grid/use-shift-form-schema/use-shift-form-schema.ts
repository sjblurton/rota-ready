import { shiftFormSchema, shiftFormSchemaNeedingRole } from '@rota-ready/shared';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';

export function useShiftFormSchema(venueId: string) {
  return useIsManagerOf(venueId) ? shiftFormSchemaNeedingRole : shiftFormSchema;
}
