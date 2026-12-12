import { shiftNeedFormSchema, type ShiftNeedForm, type ShiftNeedRequest, type Weekday } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

export function useShiftNeedForm(weekday: Weekday, defaultValues: ShiftNeedForm) {
  return useForm<ShiftNeedForm, unknown, ShiftNeedRequest>({
    resolver: zodResolver(shiftNeedFormSchema(weekday)),
    defaultValues,
  });
}
