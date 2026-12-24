import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

export function DialogCancel(props: Omit<ComponentProps<typeof Button>, 'className' | 'type' | 'variant'>) {
  const isPhone = usePhoneLayout();

  if (isPhone) {
    return null;
  }
  return <Button type="button" variant="outline" {...props} />;
}
