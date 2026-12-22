import type { ReactNode } from 'react';
import { rotaRowNameId } from '@/features/rota/components/focus-target-ids/focus-target-ids';

interface PhoneRowHeadingProps {
  staffMember: { id: string; name: string };
  name?: ReactNode;
  isRemoved: boolean;
  hours: ReactNode;
  badges: ReactNode;
}

export function PhoneRowHeading({ staffMember, name, isRemoved, hours, badges }: PhoneRowHeadingProps) {
  return (
    <th scope="rowgroup" colSpan={7} className="px-1 pt-3 pb-1 text-left font-normal whitespace-normal">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <span
          {...(!name && { id: rotaRowNameId(staffMember.id), tabIndex: -1 })}
          className={
            isRemoved
              ? 'min-w-0 font-semibold wrap-anywhere text-muted-foreground line-through'
              : 'min-w-0 font-semibold wrap-anywhere'
          }
        >
          {name ?? staffMember.name}
        </span>
        {hours}
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">{badges}</span>
    </th>
  );
}
