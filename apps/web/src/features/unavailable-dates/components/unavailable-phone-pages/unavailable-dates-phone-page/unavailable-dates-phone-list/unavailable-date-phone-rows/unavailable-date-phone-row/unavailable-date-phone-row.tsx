import type { UnavailableDate } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { PhoneEntry } from '@/components/phone-entry/phone-entry';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useRemoveUnavailableDate } from '@/features/unavailable-dates/queries/unavailable-date-mutations/unavailable-date-mutations';

type UnavailableDatePhoneRowProps = {
  venueId: string;
  unavailableDate: UnavailableDate;
  removeRef: Ref<HTMLButtonElement>;
  onRemoved: () => void;
};

export function UnavailableDatePhoneRow({
  venueId,
  unavailableDate,
  removeRef,
  onRemoved,
}: UnavailableDatePhoneRowProps) {
  const { t } = useTranslation();
  const { datesOf } = useUnavailableDateText(venueId);
  const remove = useRemoveUnavailableDate(venueId, unavailableDate, { onSuccess: onRemoved });
  const dates = datesOf(unavailableDate);

  return (
    <PhoneEntry
      title={dates}
      note={unavailableDate.note}
      removeText={t('unavailableDates.remove')}
      removeLabel={t('unavailableDates.removeLabel', { dates })}
      removeRef={removeRef}
      isRemoving={remove.isPending}
      onRemove={() => remove.mutate()}
    />
  );
}
