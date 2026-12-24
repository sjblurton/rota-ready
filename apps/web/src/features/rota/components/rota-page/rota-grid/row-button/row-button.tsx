import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

export function RowButton(props: Omit<ComponentProps<typeof Button>, 'className' | 'variant' | 'type'>) {
  const isPhone = usePhoneLayout();
  return <Button type="button" variant="outline" className={isPhone ? 'h-11 px-3.5 text-base' : ''} {...props} />;
}
