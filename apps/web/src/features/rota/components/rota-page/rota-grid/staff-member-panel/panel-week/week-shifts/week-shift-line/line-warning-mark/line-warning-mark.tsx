import { TriangleAlert } from 'lucide-react';

type LineWarningMarkProps = { id: string; words: string };

export function LineWarningMark({ id, words }: LineWarningMarkProps) {
  return (
    <span className="inline-block align-text-bottom text-warning-foreground">
      <TriangleAlert aria-hidden="true" className="size-4" />
      <span id={id} className="sr-only">
        {words}
      </span>
    </span>
  );
}
