import type { UnavailableEveryWeek } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { PhoneEntry } from '@/components/phone-entry/phone-entry';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { useRemoveUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';

type UnavailableEveryWeekPhoneRowProps = {
  venueId: string;
  entry: UnavailableEveryWeek;
  removeRef: Ref<HTMLButtonElement>;
  onRemoved: () => void;
};

export function UnavailableEveryWeekPhoneRow({
  venueId,
  entry,
  removeRef,
  onRemoved,
}: UnavailableEveryWeekPhoneRowProps) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const remove = useRemoveUnavailableEveryWeek(venueId, entry, { onSuccess: onRemoved });
  const summary = summaryOf(entry);

  return (
    <PhoneEntry
      title={summary}
      removeText={t('unavailableEveryWeek.remove')}
      removeLabel={t('unavailableEveryWeek.removeLabel', { summary })}
      removeRef={removeRef}
      isRemoving={remove.isPending}
      onRemove={() => remove.mutate()}
    />
  );
}
