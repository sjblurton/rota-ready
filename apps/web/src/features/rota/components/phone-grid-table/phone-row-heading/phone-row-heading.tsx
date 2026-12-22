import type { ReactNode } from 'react';
import { TruncatedText } from '@/components/truncated-text/truncated-text';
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
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span
          {...(!opener && { id: rotaRowNameId(staffMember.id), tabIndex: -1 })}
          className={
            isRemoved
              ? 'max-w-full min-w-0 font-semibold text-muted-foreground line-through'
              : 'max-w-full min-w-0 font-semibold'
          }
        >
          <TruncatedText text={staffMember.name} />
        </span>
        {badges}
      </span>
      {hours}
    </span>
  );
  return (
    <th scope="rowgroup" colSpan={7} className="px-1 pt-3 pb-1 text-left align-top font-normal whitespace-normal">
      <span className={action ? 'relative block pr-12' : 'block'}>
        {opener ? opener(details) : details}
        {action && <span className="absolute top-0 right-0">{action}</span>}
      </span>
    </th>
  );
}
