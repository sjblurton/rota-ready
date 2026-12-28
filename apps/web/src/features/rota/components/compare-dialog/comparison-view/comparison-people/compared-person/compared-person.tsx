import type { ComparedStaffMember, ComparedWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';
import { ComparisonNotes } from './comparison-notes/comparison-notes';
import { TotalBar } from './total-bar/total-bar';
import { WeekendStrip } from './weekend-strip/weekend-strip';

interface ComparedPersonProps {
  person: ComparedStaffMember;
  weeks: ComparedWeek[];
  mostMinutes: number;
  mostLate: number;
}

export function ComparedPerson({ person, weeks, mostMinutes, mostLate }: ComparedPersonProps) {
  const { t } = useTranslation();
  const durationText = useDurationText();
  return (
    <li className="flex min-h-16 items-center gap-2.5 border-t py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold wrap-anywhere">{person.name}</span>
        <TotalBar kind="hours" value={person.workedMinutes} most={mostMinutes}>
          {durationText(person.workedMinutes)}
          <span className="sr-only"> {t('rota.compare.ofHours')}</span>
        </TotalBar>
        <TotalBar kind="late" value={person.lateShifts} most={mostLate}>
          {t('rota.compare.late', { count: person.lateShifts })}
        </TotalBar>
        <ComparisonNotes person={person} />
      </div>
      <div className="grid shrink-0 grid-cols-[auto_auto] items-center gap-1 text-xs text-muted-foreground">
        <span aria-hidden="true">{t('rota.compare.saturdayShort')}</span>
        <WeekendStrip weeks={weeks} weekends={person.weekends} day="saturday" />
        <span aria-hidden="true">{t('rota.compare.sundayShort')}</span>
        <WeekendStrip weeks={weeks} weekends={person.weekends} day="sunday" />
      </div>
    </li>
  );
}
