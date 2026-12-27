import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { AlertDialogFooter as ShadcnAlertDialogFooter } from '@/shadcn/components/ui/alert-dialog';

type AlertDialogFooterLayout = 'row' | 'question';

const tallButtons = 'max-lg:[&>button]:min-h-11';

const phoneQuestion = [
  'mx-0 mb-0 flex-row flex-wrap gap-2.5 border-0 bg-transparent p-0 pt-5',
  '[&>button]:h-auto [&>button]:min-h-[min(--spacing(12.5),16vw)] [&>button]:flex-auto [&>button]:px-2 [&>button]:py-2',
  '[&>button]:text-base [&>button]:leading-tight [&>button]:font-semibold [&>button]:whitespace-normal',
].join(' ');

interface AlertDialogFooterProps extends Omit<ComponentProps<typeof ShadcnAlertDialogFooter>, 'className'> {
  layout?: AlertDialogFooterLayout;
}

export function AlertDialogFooter({ layout = 'row', ...props }: AlertDialogFooterProps) {
  const isPhone = usePhoneLayout();
  const isPhoneQuestion = isPhone && layout === 'question';
  return <ShadcnAlertDialogFooter className={isPhoneQuestion ? phoneQuestion : tallButtons} {...props} />;
}
