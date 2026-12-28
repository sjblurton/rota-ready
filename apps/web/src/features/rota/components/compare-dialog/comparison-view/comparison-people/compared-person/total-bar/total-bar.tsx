import type { ReactNode } from 'react';

const bars = {
  hours: { className: 'h-2.5', share: 1 },
  late: { className: 'h-1.5', share: 0.45 },
};

const ROOM_FOR_TEXT = '4.5rem';

interface TotalBarProps {
  kind: keyof typeof bars;
  value: number;
  most: number;
  children: ReactNode;
}

export function TotalBar({ kind, value, most, children }: TotalBarProps) {
  const { className, share } = bars[kind];
  return (
    <span className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {value > 0 && (
        <span
          aria-hidden="true"
          className={`shrink-0 rounded-r-sm bg-primary ${className}`}
          style={{ width: `calc((100% - ${ROOM_FOR_TEXT}) * ${(value / most) * share})` }}
        />
      )}
      <span>{children}</span>
    </span>
  );
}
