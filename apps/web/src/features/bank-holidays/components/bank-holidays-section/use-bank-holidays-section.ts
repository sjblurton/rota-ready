import { bankHolidayAreaRequestSchema, type BankHolidayAreaRequest, type BankHolidays } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useShowMoreBankHolidays } from '@/features/bank-holidays/hooks/use-show-more-bank-holidays/use-show-more-bank-holidays';
import { useSetBankHolidayArea } from '@/features/bank-holidays/queries/bank-holiday-mutations/bank-holiday-mutations';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';

function useBankHolidayAreaForm(venueId: string, { area }: BankHolidays) {
  const form = useForm({
    resolver: zodResolver(bankHolidayAreaRequestSchema),
    defaultValues: { area },
  });
  const save = useSetBankHolidayArea(venueId);

  function saveArea(request: BankHolidayAreaRequest) {
    save.mutate(request);
  }

  return {
    areaField: form.register('area'),
    error: form.formState.errors.area,
    isSaving: save.isPending,
    onSubmit: form.handleSubmit(saveArea),
  };
}

export function useBankHolidaysSection(venueId: string) {
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const areaForm = useBankHolidayAreaForm(venueId, bankHolidays);
  const list = useShowMoreBankHolidays<HTMLUListElement>(bankHolidays);

  return { ...areaForm, ...list };
}
