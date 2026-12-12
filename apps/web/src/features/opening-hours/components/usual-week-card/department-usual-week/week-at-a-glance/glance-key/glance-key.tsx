import { Lock, Moon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { glanceSegmentClassName } from '../glance-segment-style/glance-segment-style';

export function GlanceKey() {
  const { t } = useTranslation();

  return (
    <ul aria-label={t('openingHours.glance.key.label')} className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      <li className="flex items-center gap-2">
        <span aria-hidden className={cn('h-3 w-6 rounded-sm', glanceSegmentClassName.open)} />
        {t('openingHours.glance.key.open')}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={cn('h-3 w-6 rounded-sm', glanceSegmentClassName.closeDown)} />
        {t('openingHours.glance.key.closeDown')}
      </li>
      <li className="flex items-center gap-2">
        <span
          aria-hidden
          className="day-closed flex h-4 w-6 items-center justify-center rounded-sm border border-closed-border"
        >
          <Lock className="size-3" />
        </span>
        {t('openingHours.glance.key.closed')}
      </li>
      <li className="flex items-center gap-2">
        <Moon aria-hidden className="size-3.5" />
        {t('openingHours.glance.key.pastMidnight')}
      </li>
    </ul>
  );
}
