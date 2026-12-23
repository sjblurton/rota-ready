import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';

export function ShiftWarningDescriptions({ sentences }: { sentences: ShiftWarningSentence[] }) {
  return sentences.map((sentence) => (
    <span key={sentence.id} id={sentence.id} hidden>
      {sentence.text}
    </span>
  ));
}
