import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shadcn/lib/utils';

type KeySwatchProps = { className: string; icon: LucideIcon };

export function KeySwatch({ className, icon: Icon }: KeySwatchProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex size-6 shrink-0 items-center justify-center rounded border', className)}
    >
      <Icon className="size-3.5" />
    </span>
  );
}
