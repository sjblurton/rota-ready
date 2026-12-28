import type { Shift } from '@rota-ready/shared';
import { useId } from 'react';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useMaximumHoursSentence } from './use-maximum-hours-sentence';
import { useShiftRestSentences } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import { useUnavailableSentence } from './use-unavailable-sentence';

export interface ShiftWarningSentence {
  id: string;
  text: string;
}

type WithIdArguments = { text: string; key: string };

export function useShiftWarnings(rotaRef: RotaRef, shift: Shift) {
  const id = useId();
  const rest = useShiftRestSentences(rotaRef, shift.id);
  const unavailable = useUnavailableSentence(rotaRef, shift);
  const maximumHours = useMaximumHoursSentence(rotaRef, shift.staffMemberId);
  const withId = ({ text, key }: WithIdArguments): ShiftWarningSentence => ({ id: `${id}-${key}`, text });
  const restSentences = rest.map((text, index) => withId({ text, key: `rest-${index}` }));
  const unavailableSentences = unavailable ? [withId({ text: unavailable, key: 'unavailable' })] : [];
  const maximumHoursSentences = maximumHours ? [withId({ text: maximumHours, key: 'maximum-hours' })] : [];
  const sentences = [...restSentences, ...unavailableSentences, ...maximumHoursSentences];
  return {
    hasRest: restSentences.length > 0,
    isUnavailable: unavailable !== null,
    isOverMaximumHours: maximumHours !== null,
    sentences,
    maximumHoursSentences,
    describedBy: sentences.length > 0 ? sentences.map((sentence) => sentence.id).join(' ') : undefined,
  };
}
