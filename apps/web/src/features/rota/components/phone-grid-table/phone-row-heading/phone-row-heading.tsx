import type { ReactNode } from 'react';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';

interface PhoneRowHeadingProps {
  staffMember: { id: string; name: string };
  opener?: ((details: ReactNode) => ReactNode) | undefined;
  action?: ReactNode;
  isRemoved: boolean;
  hours: ReactNode;
  badges: ReactNode;
}

export function PhoneRowHeading({ staffMember, opener, action, isRemoved, hours, badges }: PhoneRowHeadingProps) {
  const details = (
    <span className="flex min-w-0 flex-col">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <span
          {...(!opener && { id: rotaRowNameId(staffMember.id), tabIndex: -1 })}
          className={
            isRemoved
              ? 'min-w-0 font-semibold wrap-anywhere text-muted-foreground line-through'
              : 'min-w-0 font-semibold wrap-anywhere'
          }
        >
          {staffMember.name}
        </span>
        {hours}
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 empty:hidden">{badges}</span>
    </span>
  );
  return (
    <th scope="rowgroup" colSpan={7} className="px-1 pt-3 pb-1 text-left align-top font-normal whitespace-normal">
      <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
        {opener ? opener(details) : details}
        {action}
      </span>
    </th>
  );
}
