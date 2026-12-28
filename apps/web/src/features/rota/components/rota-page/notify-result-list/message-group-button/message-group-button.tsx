import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { whatsAppShareUrl } from '@/features/staff-links/utils/whats-app/whats-app';
import { Button } from '@/shadcn/components/ui/button';
import type { NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';

export function MessageGroupButton({ week }: { week: NotifiedWeek }) {
  const { news, venueName, departmentName, weekStart } = week;
  const { t } = useTranslation();
  const message = t(`rota.notify.whatsApp.group.${news}`, {
    context: departmentName ? 'department' : '',
    department: departmentName ?? '',
    venueName,
    date: formatLocalDate(weekStart),
  });

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <Button className="max-lg:h-12 max-lg:text-base" asChild>
        <a href={whatsAppShareUrl(message)} target="_blank" rel="noreferrer">
          {t('rota.notify.messageGroup')}
        </a>
      </Button>
      <p className="text-sm text-muted-foreground">{t('rota.notify.sendOnce')}</p>
    </div>
  );
}
