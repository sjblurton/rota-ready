import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';

export interface DialogAction {
  label: string;
  onClick?: () => void;
  isDisabled?: boolean;
  isDestructive?: boolean;
}

export interface MainDialogAction extends DialogAction {
  isSubmit?: boolean;
}

function variantOf(action: MainDialogAction, isMain: boolean) {
  if (action.isDestructive) {
    return 'destructive';
  }
  return isMain ? 'default' : 'outline';
}

type SlotProps = Omit<ComponentProps<'button'>, 'type' | 'disabled' | 'children'>;

export function ActionButton({
  action,
  isMain = false,
  ...slotProps
}: { action: MainDialogAction; isMain?: boolean } & SlotProps) {
  return (
    <Button
      {...slotProps}
      type={action.isSubmit ? 'submit' : 'button'}
      variant={variantOf(action, isMain)}
      disabled={action.isDisabled ?? false}
      {...(action.onClick && { onClick: action.onClick })}
    >
      {action.label}
    </Button>
  );
}
