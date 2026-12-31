import type { LucideIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';

interface WeekArrowButtonProps {
  label: string;
  icon: LucideIcon;
  onPress: (() => void) | undefined;
}

export function WeekArrowButton({ label, icon: Icon, onPress }: WeekArrowButtonProps) {
  return (
    <Button
      variant="ghost"
      className="size-11 px-0 text-muted-foreground aria-disabled:opacity-30"
      aria-label={label}
      aria-disabled={!onPress}
      onClick={onPress}
    >
      <Icon aria-hidden="true" className="size-7" />
    </Button>
  );
}
