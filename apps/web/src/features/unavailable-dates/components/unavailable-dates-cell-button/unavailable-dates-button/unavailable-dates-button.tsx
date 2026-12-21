import type { StaffMember } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { UnavailableDatesSummary } from '@/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';

type TriggerProps = Omit<ComponentProps<'button'>, 'children' | 'className' | 'aria-label'>;

type UnavailableDatesButtonProps = TriggerProps & {
  venueId: string;
  staffMember: StaffMember;
  onEdit: () => void;
};

export function UnavailableDatesButton({
  venueId,
  staffMember,
  onEdit,
  onClick,
  ...triggerProps
}: UnavailableDatesButtonProps) {
  const { t } = useTranslation();
  const summary = useUnavailableDatesSummaryText(venueId, staffMember);

  return (
    <Button
      {...triggerProps}
      variant="ghost"
      aria-label={t('unavailableDates.editLabel', { dates: summary.text, name: staffMember.name })}
      className="h-auto min-h-12 w-full max-w-56 justify-start rounded-none p-2 font-normal"
      onClick={(event) => {
        onClick?.(event);
        onEdit();
      }}
    >
      <span className="truncate">
        <UnavailableDatesSummary venueId={venueId} staffMember={staffMember} />
      </span>
    </Button>
  );
}
