import type { ReactNode } from 'react';
import { DialogBody } from '@/components/dialog-body/dialog-body';

const flatCard =
  '*:shrink-0 **:data-[slot=card]:shrink-0 **:data-[slot=card]:rounded-none **:data-[slot=card]:bg-transparent **:data-[slot=card]:ring-0 **:data-[slot=card]:[--card-spacing:0px] **:data-[slot=card]:gap-4';

export function SettingsCardBody({ children }: { children: ReactNode }) {
  return <DialogBody className={flatCard}>{children}</DialogBody>;
}
