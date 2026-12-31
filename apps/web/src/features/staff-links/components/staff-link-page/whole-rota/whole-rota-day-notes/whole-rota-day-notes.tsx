import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { useDayNotes } from './use-day-notes/use-day-notes';

export function WholeRotaDayNotes({ days }: { days: RotaDay[] }) {
  const notes = useDayNotes(days);

  if (notes.length === 0) {
    return null;
  }

  return <p className="text-center text-sm text-muted-foreground">{notes.join(' · ')}</p>;
}
