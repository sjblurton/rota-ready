import { createContext, use, type MouseEvent, type ReactNode } from 'react';
import { dayHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { SheetTrigger } from '@/shadcn/components/ui/sheet';

export interface DaySheetOpener {
  shownDate: string | undefined;
  clickHeading: (date: string, event: MouseEvent) => void;
}

export const DaySheetOpenerContext = createContext<DaySheetOpener | null>(null);

export function DaySheetTrigger({ date, children }: { date: string; children: ReactNode }) {
  const opener = use(DaySheetOpenerContext);
  const focusTargets = useRotaFocusTargets();
  const Trigger = usePhoneLayout() ? DialogTrigger : SheetTrigger;

  return (
    <Trigger
      asChild
      ref={focusTargets.register(dayHeadingId(date))}
      aria-expanded={opener?.shownDate === date}
      onClick={(event) => opener?.clickHeading(date, event)}
    >
      {children}
    </Trigger>
  );
}
