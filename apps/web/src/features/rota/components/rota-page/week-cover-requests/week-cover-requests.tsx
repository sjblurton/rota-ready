import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { coverRequestButtonId } from '../focus-target-ids/focus-target-ids';
import { useOpenedShift } from '../use-opened-shift/use-opened-shift';
import { useRotaFocusTargets } from '../use-rota-focus-targets/use-rota-focus-targets';
import { CoverRequestButton } from './cover-request-button/cover-request-button';
import { useWeekCoverRequests, type CoverRequestLine } from './use-week-cover-requests/use-week-cover-requests';

export function WeekCoverRequests({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setOpened } = useOpenedShift();
  const focusTargets = useRotaFocusTargets();
  const requests = useWeekCoverRequests(rotaRef);
  const hasSeveral = requests.length > 1;

  function labelOf({ name, department, day }: CoverRequestLine) {
    if (hasSeveral) {
      return department
        ? t('rota.coverRequests.lineInDepartment', { name, department, day })
        : t('rota.coverRequests.line', { name, day });
    }
    return department
      ? t('rota.coverRequests.oneInDepartment', { name, department, day })
      : t('rota.coverRequests.one', { name, day });
  }

  function open({ departmentId, shiftId }: CoverRequestLine) {
    setOpened({ departmentId, shiftId });
    if (departmentId !== rotaRef.departmentId) {
      void navigate({
        to: '/venues/$venueId/rota/$weekStart',
        params: { venueId: rotaRef.venueId, weekStart: rotaRef.weekStart },
        search: { department: departmentId },
      });
    }
  }

  if (requests.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t('rota.coverRequests.label')}
      className="rounded-sm bg-needs-cover p-1 text-needs-cover-foreground max-lg:-mx-(--page-gutter) max-lg:rounded-none max-lg:px-(--page-gutter)"
    >
      {hasSeveral && (
        <p className="px-3 pt-2 text-sm font-medium">{t('rota.coverRequests.several', { count: requests.length })}</p>
      )}
      <ul>
        {requests.map((request) => (
          <li key={request.shiftId}>
            <CoverRequestButton
              ref={focusTargets.register(coverRequestButtonId(request.shiftId))}
              label={labelOf(request)}
              onClick={() => open(request)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
