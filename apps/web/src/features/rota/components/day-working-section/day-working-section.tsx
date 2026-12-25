import type { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';

interface DayWorkingSectionProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  isNobodyWorking: boolean;
  children: ReactNode;
}

export function DayWorkingSection({ headingRef, isNobodyWorking, children }: DayWorkingSectionProps) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="day-sheet-working" className="flex flex-col gap-1">
      <h3 ref={headingRef} id="day-sheet-working" tabIndex={-1} className="font-semibold outline-none">
        {t('rota.daySheet.workingHeading')}
      </h3>
      {isNobodyWorking && <p className="text-sm text-muted-foreground">{t('rota.daySheet.nobodyWorking')}</p>}
      {!isNobodyWorking && (
        <ItemGroup layout="ruled" aria-label={t('rota.daySheet.workingList')}>
          {children}
        </ItemGroup>
      )}
    </section>
  );
}
