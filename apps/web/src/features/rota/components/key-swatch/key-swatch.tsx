import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shadcn/lib/utils';

type KeySwatchProps = { className: string } & ({ icon: LucideIcon } | { text: string });

export function KeySwatch({ className, ...content }: KeySwatchProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded border text-[0.6875rem] font-bold',
        className,
      )}
    >
      {'icon' in content ? <content.icon className="size-3.5" /> : content.text}
    </span>
  );
}
