import { formatYearlyDate, type ComparedStaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function ComparisonNotes({ person }: { person: ComparedStaffMember }) {
  const { t } = useTranslation();
  const { unavailableWeeks, unavailableDays, firstOnRota, otherDepartments } = person;
  const notes = [
    unavailableWeeks > 0 && t('rota.compare.unavailableWeeks', { count: unavailableWeeks }),
    unavailableDays > 0 && t('rota.compare.unavailableDays', { count: unavailableDays }),
    firstOnRota && t('rota.compare.firstOnRota', { date: formatYearlyDate(firstOnRota) }),
    ...otherDepartments.map((department) => t('rota.compare.includesDepartment', { department })),
  ].filter(Boolean);

  if (notes.length === 0) {
    return null;
  }

  return <span className="text-xs text-muted-foreground">{notes.join(' · ')}</span>;
}
