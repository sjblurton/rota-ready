import { useEffect } from 'react';
import type { FieldPath, FieldValues, UseFormSetFocus } from 'react-hook-form';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function useFocusOnMount<T extends FieldValues>(
  setFocus: UseFormSetFocus<T>,
  name: FieldPath<T>,
  { shouldSelect = false }: { shouldSelect?: boolean } = {},
) {
  const isPhone = usePhoneLayout();

  useEffect(() => {
    if (!isPhone) {
      setFocus(name, { shouldSelect });
    }
  }, [isPhone, setFocus, name, shouldSelect]);
}
