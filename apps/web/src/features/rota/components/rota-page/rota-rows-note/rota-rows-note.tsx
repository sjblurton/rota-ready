import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaRowsNote } from './use-rota-rows-note';

interface RotaRowsNoteProps {
  rotaRef: RotaRef;
  noRows: string;
}

export function RotaRowsNote({ rotaRef, noRows }: RotaRowsNoteProps) {
  const note = useRotaRowsNote({ rotaRef, noRows });

  if (note === null) {
    return null;
  }
  return <p className="text-sm text-muted-foreground">{note}</p>;
}
