import { unavailableClashesOf, unavailableOfStaffMember, type Shift } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';
import { RestBadge, useShiftRestSentences } from '@/features/rota/components/rota-page/rest-warnings/rest-warnings';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/rota-grid/unavailable-clash-text/unavailable-clash-text';
import { useUnavailableOnRota } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';

interface ShiftWarningSentence {
  id: string;
  text: string;
}

function useUnavailableSentence(rotaRef: RotaRef, shift: Shift): string | null {
  const { t } = useTranslation();
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const { dates, everyWeek } = useUnavailableOnRota(rotaRef.venueId);
  const clashText = useUnavailableClashText();
  const clashes = unavailableClashesOf(
    { startsAt: new Date(shift.startsAt), endsAt: new Date(shift.endsAt) },
    unavailableOfStaffMember(shift.staffMemberId, { dates, everyWeek }),
    timeZone,
  );
  if (clashes.length === 0) return null;
  return t('rota.unavailableWarning.shift', {
    name: staffMembers.find(({ id }) => id === shift.staffMemberId)?.name ?? '',
    when: clashText(clashes),
  });
}

function useMaximumHoursSentence(rotaRef: RotaRef, staffMemberId: string): string | null {
  const { t, i18n } = useTranslation();
  const { maximumHoursWarnings } = useRotaWeek(rotaRef);
  const duration = useDurationText();
  const warning = maximumHoursWarnings.find((each) => each.staffMemberId === staffMemberId);
  if (!warning) return null;
  const values = { worked: duration(warning.workedMinutes), maximum: duration(warning.maximumMinutes) };
  if (warning.otherDepartments.length === 0) return t('rota.maximumHoursWarning.shift', values);
  const others = new Intl.ListFormat(i18n.language).format(
    warning.otherDepartments.map(({ department, minutes }) =>
      t('rota.maximumHoursWarning.inDepartment', { worked: duration(minutes), department }),
    ),
  );
  return t('rota.maximumHoursWarning.shiftWithOtherDepartments', { ...values, others });
}

export function useShiftWarnings(rotaRef: RotaRef, shift: Shift) {
  const id = useId();
  const rest = useShiftRestSentences(rotaRef, shift.id);
  const unavailable = useUnavailableSentence(rotaRef, shift);
  const maximumHours = useMaximumHoursSentence(rotaRef, shift.staffMemberId);
  const withId = (text: string, key: string): ShiftWarningSentence => ({ id: `${id}-${key}`, text });
  const restSentences = rest.map((text, index) => withId(text, `rest-${index}`));
  const unavailableSentences = unavailable ? [withId(unavailable, 'unavailable')] : [];
  const maximumHoursSentences = maximumHours ? [withId(maximumHours, 'maximum-hours')] : [];
  const sentences = [...restSentences, ...unavailableSentences, ...maximumHoursSentences];
  return {
    hasRest: restSentences.length > 0,
    isUnavailable: unavailable !== null,
    isOverMaximumHours: maximumHours !== null,
    sentences,
    sentencesTheFormDoesNotShow: [...restSentences, ...maximumHoursSentences],
    describedBy: sentences.length > 0 ? sentences.map((sentence) => sentence.id).join(' ') : undefined,
  };
}

export function ShiftWarningBadges({ rotaRef, shift }: { rotaRef: RotaRef; shift: Shift }) {
  const { t } = useTranslation();
  const { hasRest, isUnavailable, isOverMaximumHours } = useShiftWarnings(rotaRef, shift);
  if (!hasRest && !isUnavailable && !isOverMaximumHours) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {hasRest && <RestBadge />}
      {isUnavailable && <WarningBadge label={t('rota.unavailableWarning.badge')} />}
      {isOverMaximumHours && <WarningBadge label={t('rota.maximumHoursWarning.badge')} />}
    </div>
  );
}

export function ShiftWarningDescriptions({ sentences }: { sentences: ShiftWarningSentence[] }) {
  return sentences.map((sentence) => (
    <span key={sentence.id} id={sentence.id} hidden>
      {sentence.text}
    </span>
  ));
}

export function ShiftWarningNotes({ sentences }: { sentences: ShiftWarningSentence[] }) {
  if (sentences.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {sentences.map((sentence) => (
        <li
          key={sentence.id}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {sentence.text}
        </li>
      ))}
    </ul>
  );
}
