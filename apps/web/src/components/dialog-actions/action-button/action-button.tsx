import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';

export interface DialogAction {
  label: string;
  onClick?: () => void;
  isDisabled?: boolean;
  isDestructive?: boolean;
}

export type MainDialogAction = DialogAction &
  ({ isSubmit: true; onClick?: () => void } | { isSubmit?: false; onClick: () => void });

function variantOf(action: DialogAction, isMain: boolean) {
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
}: { action: DialogAction & { isSubmit?: boolean }; isMain?: boolean } & SlotProps) {
  return (
    <Button
      {...slotProps}
      data-action={isMain ? 'main' : 'second'}
      type={action.isSubmit ? 'submit' : 'button'}
      variant={variantOf(action, isMain)}
      disabled={action.isDisabled ?? false}
      {...(action.onClick && { onClick: action.onClick })}
    >
      {action.label}
    </Button>
  );
}
