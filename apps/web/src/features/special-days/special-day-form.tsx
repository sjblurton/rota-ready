import type { BankHoliday, SpecialDay } from '@rota-ready/shared';
import { AddSpecialDayForm } from '@/features/special-days/special-day-form/add-special-day-form';
import { EditSpecialDayForm } from '@/features/special-days/special-day-form/edit-special-day-form';

type SpecialDayFormProps = { venueId: string; onDone: () => void } & (
  | { bankHoliday: BankHoliday | null }
  | { specialDay: SpecialDay }
);

export function SpecialDayForm(props: SpecialDayFormProps) {
  if ('specialDay' in props) {
    return <EditSpecialDayForm venueId={props.venueId} specialDay={props.specialDay} onDone={props.onDone} />;
  }
  return <AddSpecialDayForm venueId={props.venueId} bankHoliday={props.bankHoliday} onDone={props.onDone} />;
}
