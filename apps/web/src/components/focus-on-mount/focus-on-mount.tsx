import type { FieldPath, FieldValues, UseFormSetFocus } from 'react-hook-form';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

type FocusOnMountProps<T extends FieldValues> = { setFocus: UseFormSetFocus<T>; name: FieldPath<T> };

export function FocusOnMount<T extends FieldValues>({ setFocus, name }: FocusOnMountProps<T>) {
  useFocusOnMount(setFocus, name);
  return null;
}
