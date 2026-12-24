import { cva } from 'class-variance-authority';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';

const nameLink = cva('text-inherit underline decoration-dotted underline-offset-4', {
  variants: {
    onPhone: { true: 'min-h-11' },
    removed: { true: 'text-muted-foreground line-through' },
  },
});

interface StaffMemberNameButtonProps extends ComponentProps<'button'> {
  staffMemberName: string;
  details: ReactNode;
  isRemoved: boolean;
}

export function StaffMemberNameButton({
  staffMemberName,
  details,
  isRemoved,
  className,
  ...buttonProps
}: StaffMemberNameButtonProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const descriptionId = useId();

  return (
    <Button
      variant={details ? 'ghost' : 'link'}
      className={cn(
        'h-auto min-h-0 p-0 text-left font-[inherit] whitespace-normal',
        details
          ? 'min-h-11 w-full min-w-0 justify-start rounded-md px-2 py-1'
          : nameLink({ onPhone: isPhone, removed: isRemoved }),
        className,
      )}
      {...buttonProps}
      {...(details
        ? { 'aria-describedby': descriptionId }
        : { 'aria-label': t('rota.staffPanel.open', { name: staffMemberName }) })}
    >
      {details ?? staffMemberName}
      {details && (
        <span id={descriptionId} hidden>
          {t('rota.staffPanel.opensDescription')}
        </span>
      )}
    </Button>
  );
}
