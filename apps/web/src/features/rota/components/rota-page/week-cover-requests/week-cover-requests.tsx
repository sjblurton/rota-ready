import { useNavigate } from '@tanstack/react-router';
import { Hand } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/features/rota/components/rota-page/accordion-line/accordion-line';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { coverRequestsId } from '../focus-target-ids/focus-target-ids';
import { useOpenedShift } from '../use-opened-shift/use-opened-shift';
import { useRotaFocusTargets } from '../use-rota-focus-targets/use-rota-focus-targets';
import { CoverRequestList } from './cover-request-list/cover-request-list';
import { useFoldMode } from './use-fold-mode/use-fold-mode';
import { useKeptFocus } from './use-kept-focus/use-kept-focus';
import { useWeekCoverRequests, type CoverRequestLine } from './use-week-cover-requests/use-week-cover-requests';

export function WeekCoverRequests({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPhone = usePhoneLayout();
  const { setOpened } = useOpenedShift();
  const focusTargets = useRotaFocusTargets();
  const { requests, isFirstLoad } = useWeekCoverRequests(rotaRef);
  const count = requests.length;
  const { mode, changeOpen } = useFoldMode({ count, isFirstLoad });
  const keepFocus = useKeptFocus();
  const isFold = mode === 'closed' || mode === 'open';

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

  function foldLabel() {
    if (count === 0) {
      return t('rota.coverRequests.none');
    }
    if (isPhone) {
      return mode === 'open'
        ? t('rota.coverRequests.tapToHide', { count })
        : t('rota.coverRequests.tapToSee', { count });
    }
    return (
      <span className="flex gap-3">
        {t('rota.coverRequests.several', { count })}
        <span className="font-normal underline">
          {mode === 'open' ? t('rota.coverRequests.hide') : t('rota.coverRequests.showAll')}
        </span>
      </span>
    );
  }

  if (mode === 'nothing') {
    return null;
  }

  const list = (
    <CoverRequestList requests={requests} isShortWording={isFold || count > 1} rowRef={keepFocus} onOpen={open} />
  );

  return (
    <section
      ref={focusTargets.register(coverRequestsId)}
      aria-label={t('rota.coverRequests.label')}
      className="overflow-hidden rounded-sm bg-needs-cover text-needs-cover-foreground max-lg:-mx-(--page-gutter) max-lg:rounded-none"
    >
      {isFold ? (
        <div key="fold" ref={keepFocus}>
          <AccordionLine
            tone="needsCover"
            icon={<Hand aria-hidden="true" className="size-4.5 shrink-0" />}
            label={foldLabel()}
            isOpen={mode === 'open'}
            onOpenChange={changeOpen}
          >
            <div className="-mx-3">{list}</div>
          </AccordionLine>
        </div>
      ) : (
        <div key="plain" className="p-1 max-lg:px-(--page-gutter)">
          {count > 1 && <p className="px-3 pt-2 text-sm font-medium">{t('rota.coverRequests.several', { count })}</p>}
          {list}
        </div>
      )}
    </section>
  );
}
