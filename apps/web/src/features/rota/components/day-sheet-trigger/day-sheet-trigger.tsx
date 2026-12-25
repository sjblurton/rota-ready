import { createContext, use, type MouseEvent, type ReactNode } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { SheetTrigger } from '@/shadcn/components/ui/sheet';

export interface DaySheetOpener {
  shownDate: string | undefined;
  clickHeading: (date: string, event: MouseEvent) => void;
  registerHeading: (date: string) => (heading: HTMLButtonElement | null) => void;
}

export const DaySheetOpenerContext = createContext<DaySheetOpener | null>(null);

export function DaySheetTrigger({ date, children }: { date: string; children: ReactNode }) {
  const opener = use(DaySheetOpenerContext);
  const Trigger = usePhoneLayout() ? DialogTrigger : SheetTrigger;

  return (
    <Trigger
      asChild
      ref={opener?.registerHeading(date)}
      aria-expanded={opener?.shownDate === date}
      onClick={(event) => opener?.clickHeading(date, event)}
    >
      {children}
    </Trigger>
  );
}
