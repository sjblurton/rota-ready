import { useEffect } from 'react';
import type { FieldPath, FieldValues, UseFormSetFocus } from 'react-hook-form';

export function useFocusOnMount<T extends FieldValues>(
  setFocus: UseFormSetFocus<T>,
  name: FieldPath<T>,
  { shouldSelect = false }: { shouldSelect?: boolean } = {},
) {
  useEffect(() => setFocus(name, { shouldSelect }), [setFocus, name, shouldSelect]);
}
