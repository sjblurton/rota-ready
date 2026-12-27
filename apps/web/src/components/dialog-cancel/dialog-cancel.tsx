import { useContext, type ComponentProps } from 'react';
import { IsHeldOpenContext } from '@/lib/hold-open/hold-open';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

export function DialogCancel(props: Omit<ComponentProps<typeof Button>, 'className' | 'type' | 'variant'>) {
  const isPhone = usePhoneLayout();
  const isHeld = useContext(IsHeldOpenContext);

  if (isPhone) {
    return null;
  }
  return <Button type="button" variant="outline" {...props} disabled={isHeld || props.disabled} />;
}
