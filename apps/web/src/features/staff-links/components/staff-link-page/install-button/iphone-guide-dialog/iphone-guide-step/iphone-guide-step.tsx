import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface IphoneGuideStepProps {
  icon: LucideIcon;
  iconName: string;
  children: ReactNode;
}

export function IphoneGuideStep({ icon: Icon, iconName, children }: IphoneGuideStepProps) {
  return (
    <li className="flex flex-col gap-3">
      <p className="text-base">{children}</p>
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted px-4 py-3">
        <span className="text-base font-medium">{iconName}</span>
        <Icon aria-hidden="true" className="size-7 text-primary" />
      </div>
    </li>
  );
}
