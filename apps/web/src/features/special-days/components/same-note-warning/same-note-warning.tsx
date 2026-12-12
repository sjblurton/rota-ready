import { formatLocalDate, specialDayWithSameNoteNearby, type SpecialDayForm } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { TriangleAlertIcon } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';

function yearOf(localDate: string): string {
  return localDate.slice(0, 4);
}

interface SameNoteWarningProps {
  venueId: string;
  editedSpecialDayId: string | null;
}

export function SameNoteWarning({ venueId, editedSpecialDayId }: SameNoteWarningProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<SpecialDayForm>();
  const [date, note] = useWatch({ control, name: ['date', 'note'] });
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const nearby = specialDayWithSameNoteNearby({ id: editedSpecialDayId, date, note: note ?? null }, specialDays);
  if (!nearby) return null;

  const shownDate = formatLocalDate(nearby.date, { withYear: yearOf(nearby.date) !== yearOf(date) });

  return (
    <Alert role="status" className="border-warning-border bg-warning text-warning-foreground">
      <TriangleAlertIcon aria-hidden="true" />
      <AlertDescription className="text-warning-foreground">
        {t('specialDays.form.sameNoteNearby', { note: nearby.specialDay.note, date: shownDate })}
      </AlertDescription>
    </Alert>
  );
}
