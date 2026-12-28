import { weekendDayStateSchema, type Comparison } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ComparedPerson } from './compared-person/compared-person';
import { ComparisonLegend } from './comparison-legend/comparison-legend';
import { WeekHeads } from './week-heads/week-heads';

interface ComparisonPeopleProps {
  rotaRef: RotaRef;
  comparison: Comparison;
  hasSeveralDepartments: boolean;
}

export function ComparisonPeople({
  rotaRef,
  comparison: { weeks, staff },
  hasSeveralDepartments,
}: ComparisonPeopleProps) {
  const { t } = useTranslation();
  if (staff.length === 0) {
    return <p className="text-muted-foreground">{t('rota.compare.nobody')}</p>;
  }

  const mostMinutes = Math.max(...staff.map(({ workedMinutes }) => workedMinutes));
  const mostLate = Math.max(...staff.map(({ lateShifts }) => lateShifts));
  const hasPlanned = staff.some(({ weekends }) =>
    weekends.some(
      ({ saturday, sunday }) =>
        saturday === weekendDayStateSchema.enum.planned || sunday === weekendDayStateSchema.enum.planned,
    ),
  );
  const isOnlyADraft = weeks.length === 1 && weeks.every(({ isDraft }) => isDraft);

  return (
    <div className="flex flex-col gap-2">
      {isOnlyADraft && <p className="text-sm text-muted-foreground">{t('rota.compare.onlyDraft')}</p>}
      <ComparisonLegend hasPlanned={hasPlanned} />
      <WeekHeads weeks={weeks} />
      <ul aria-label={t('rota.compare.list')} className="flex flex-col">
        {staff.map((person) => (
          <ComparedPerson
            key={person.staffMemberId}
            rotaRef={rotaRef}
            person={person}
            weeks={weeks}
            mostMinutes={mostMinutes}
            mostLate={mostLate}
          />
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        {t(hasSeveralDepartments ? 'rota.compare.lateNoteDepartments' : 'rota.compare.lateNote')}
      </p>
    </div>
  );
}
