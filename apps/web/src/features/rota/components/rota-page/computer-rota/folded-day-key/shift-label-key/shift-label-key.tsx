import { DAILY_REST_HOURS, WEEKLY_REST_HOURS, shiftResponse } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';

export function ShiftLabelKey() {
  const { t } = useTranslation();
  const labels: { name: string; label: ReactNode; words: string }[] = [
    {
      name: 'pending',
      label: <ShiftResponseBadge shift={{ response: shiftResponse.pending, started: false }} />,
      words: t('rota.shiftLabelKey.pending'),
    },
    {
      name: 'confirmed',
      label: <ShiftResponseBadge shift={{ response: shiftResponse.confirmed, started: false }} />,
      words: t('rota.shiftLabelKey.confirmed'),
    },
    {
      name: 'needsCover',
      label: <ShiftResponseBadge shift={{ response: shiftResponse.confirmed, started: false, coverRequest: {} }} />,
      words: t('rota.shiftLabelKey.needsCover'),
    },
    {
      name: 'noReply',
      label: <ShiftResponseBadge shift={{ response: shiftResponse.pending, started: true }} />,
      words: t('rota.shiftLabelKey.noReply'),
    },
    {
      name: 'changed',
      label: <Badge variant="secondary">{t('rota.changed')}</Badge>,
      words: t('rota.shiftLabelKey.changed'),
    },
    {
      name: 'added',
      label: <Badge variant="secondary">{t('rota.added')}</Badge>,
      words: t('rota.shiftLabelKey.added'),
    },
    {
      name: 'removed',
      label: <Badge variant="secondary">{t('rota.removed')}</Badge>,
      words: t('rota.shiftLabelKey.removed'),
    },
    {
      name: 'rest',
      label: <WarningBadge label={t('rota.restWarning.badge')} />,
      words: t('rota.shiftLabelKey.rest', {
        dailyRestHours: DAILY_REST_HOURS,
        weeklyRestHours: WEEKLY_REST_HOURS,
      }),
    },
    {
      name: 'unavailable',
      label: <WarningBadge label={t('rota.unavailableWarning.badge')} />,
      words: t('rota.shiftLabelKey.unavailable'),
    },
    {
      name: 'maximumHours',
      label: <WarningBadge label={t('rota.maximumHoursWarning.badge')} />,
      words: t('rota.shiftLabelKey.maximumHours'),
    },
    {
      name: 'drafted',
      label: <Badge variant="outline">{t('rota.draft.draftedBadge')}</Badge>,
      words: t('rota.shiftLabelKey.drafted'),
    },
    {
      name: 'venueClosed',
      label: <Badge variant="outline">{t('rota.venueClosed')}</Badge>,
      words: t('rota.shiftLabelKey.venueClosed'),
    },
    {
      name: 'noCloseTime',
      label: <Badge variant="destructive">{t('rota.noCloseTime')}</Badge>,
      words: t('rota.shiftLabelKey.noCloseTime'),
    },
    {
      name: 'notFollowingClose',
      label: <WarningBadge label={t('rota.notFollowingClose')} />,
      words: t('rota.shiftLabelKey.notFollowingClose'),
    },
  ];
  return (
    <ul
      aria-label={t('rota.shiftLabelKey.label')}
      className="grid gap-x-6 gap-y-2 border-t pt-3 text-sm lg:grid-cols-2"
    >
      {labels.map(({ name, label, words }) => (
        <li key={name} className="flex items-start gap-2">
          <span className="flex w-36 shrink-0">{label}</span>
          <span className="min-w-0">{words}</span>
        </li>
      ))}
    </ul>
  );
}
