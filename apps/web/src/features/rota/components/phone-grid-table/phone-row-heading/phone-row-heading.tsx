import type { ReactNode } from 'react';
import { TruncatedText } from '@/components/truncated-text/truncated-text';

interface PhoneRowHeadingProps {
  staffMember: { id: string; name: string };
  opener?: ((details: ReactNode) => ReactNode) | undefined;
  isRemoved: boolean;
  hours: ReactNode;
  badges: ReactNode;
}

export function PhoneRowHeading({ staffMember, opener, isRemoved, hours, badges }: PhoneRowHeadingProps) {
  const details = (
    <span className="flex w-full min-w-0 items-center justify-between gap-2.5">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={
            isRemoved
              ? 'max-w-full min-w-0 text-base font-semibold text-muted-foreground line-through'
              : 'max-w-full min-w-0 text-base font-semibold'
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
    <th scope="rowgroup" colSpan={7} className="p-0 text-left align-top font-normal whitespace-normal">
      {opener ? opener(details) : <span className="flex min-h-11 items-center px-2 py-1">{details}</span>}
    </th>
  );
}
