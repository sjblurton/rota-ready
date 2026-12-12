import { specialDayFormSchema, type SpecialDayForm, type SpecialDayRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

export function useSpecialDayForm(defaultValues: SpecialDayForm) {
  return useForm<SpecialDayForm, unknown, SpecialDayRequest>({
    resolver: zodResolver(specialDayFormSchema),
    defaultValues,
  });
}
