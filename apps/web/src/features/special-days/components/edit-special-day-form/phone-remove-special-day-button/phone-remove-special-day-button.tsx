import type { SpecialDay } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useRemoveSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

function fallsOnItsDate(yearly: SpecialDay, { date }: SpecialDay): boolean {
  return yearly.followsBankHoliday
    ? yearly.followsBankHoliday.dates.includes(date)
    : yearly.date.slice(5) === date.slice(5);
}

function consequenceKeyOf(specialDay: SpecialDay, specialDays: SpecialDay[]) {
  if (specialDay.repeatsEveryYear) {
    return 'specialDays.onPhone.removeEveryYear';
  }
  const isYearlyUnderneath = specialDays.some((other) => other.repeatsEveryYear && fallsOnItsDate(other, specialDay));
  return isYearlyUnderneath ? 'specialDays.onPhone.removeOneOfYearly' : 'specialDays.onPhone.removeOneDay';
}

type PhoneRemoveSpecialDayButtonProps = {
  venueId: string;
  specialDay: SpecialDay;
  disabled: boolean;
  onDone: () => void;
};

export function PhoneRemoveSpecialDayButton({
  venueId,
  specialDay,
  disabled,
  onDone,
}: PhoneRemoveSpecialDayButtonProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const remove = useRemoveSpecialDay(
    { venueId, specialDayId: specialDay.id },
    { onSuccess: onDone, showsErrorToast: false },
  );

  function ask() {
    askToConfirm({
      actionKey: `remove-special-day:${specialDay.id}`,
      title: t('specialDays.onPhone.removeTitle'),
      consequence: t(consequenceKeyOf(specialDay, specialDays)),
      confirmLabel: t('specialDays.onPhone.removeConfirm'),
      kind: 'destructive',
      onConfirm: () => remove.mutateAsync(),
    });
  }

  if (!isPhone) {
    return null;
  }

  return (
    <DestructiveButton
      type="button"
      disabled={disabled}
      className="h-11 w-full shrink-0 text-base font-semibold"
      onClick={ask}
    >
      {t('specialDays.form.remove')}
    </DestructiveButton>
  );
}
