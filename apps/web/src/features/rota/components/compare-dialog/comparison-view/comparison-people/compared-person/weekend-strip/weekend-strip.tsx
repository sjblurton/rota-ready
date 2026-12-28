import { addDays, formatYearlyDate, type ComparedStaffMember, type ComparedWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { WeekendSquare } from '@/features/rota/components/weekend-square/weekend-square';

const SATURDAY = 5;

interface WeekendStripProps {
  weeks: ComparedWeek[];
  weekends: ComparedStaffMember['weekends'];
  day: 'saturday' | 'sunday';
}

export function WeekendStrip({ weeks, weekends, day }: WeekendStripProps) {
  const { t } = useTranslation();
  const squares = weeks.flatMap(({ weekStart, isDraft }, index) => {
    const state = weekends[index]?.[day];
    return state ? [{ weekStart, isDraft, state }] : [];
  });
  const described = squares.map(({ weekStart, isDraft, state }) =>
    t(isDraft ? 'rota.compare.draftWeekend' : 'rota.compare.weekend', {
      date: formatYearlyDate(addDays(weekStart, SATURDAY)),
      state: t(`rota.compare.state.${state}`),
    }),
  );
  return (
    <span
      role="img"
      aria-label={t(`rota.compare.strip.${day}`, { weekends: described.join(', ') })}
      className="flex gap-3"
    >
      {squares.map(({ weekStart, state }) => (
        <WeekendSquare key={weekStart} state={state} />
      ))}
    </span>
  );
}
