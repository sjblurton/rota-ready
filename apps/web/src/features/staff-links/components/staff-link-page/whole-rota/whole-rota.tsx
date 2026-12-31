import { formatWeekRange, rotaStatus, type StaffLinkRotaRef } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import {
  staffLinkPageQuery,
  staffLinkRotaQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useBackToShifts } from './use-back-to-shifts/use-back-to-shifts';
import { WholeRotaDayNotes } from './whole-rota-day-notes/whole-rota-day-notes';
import { WholeRotaGrid } from './whole-rota-grid/whole-rota-grid';

interface WholeRotaProps {
  token: string;
  rotaRef: StaffLinkRotaRef & { departmentName: string };
}

export function WholeRota({ token, rotaRef }: WholeRotaProps) {
  const { t } = useTranslation();
  const {
    data: { today, timeZone, showsDepartments, app },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const { data: rota } = useSuspenseQuery(staffLinkRotaQuery(token, rotaRef));
  const backToShifts = useBackToShifts();

  const range = t('rota.phone.weekRange', formatWeekRange(rotaRef.weekStart, { today }));
  const days = rotaDaysOf({
    weekStart: rotaRef.weekStart,
    today,
    closedDates: rota.closedDates,
    bankHolidays: rota.bankHolidays,
  });
  const isPublished = rota.status === rotaStatus.published;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-2 px-6 pb-6 [--page-gutter:--spacing(6)]">
      <div className="-mx-(--page-gutter) flex items-center gap-2 border-b px-2 py-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={t('staffLink.wholeRota.back')}
          onClick={backToShifts}
        >
          <ArrowLeft aria-hidden="true" className="size-6" />
        </Button>
        <h1 className="font-semibold">{t('staffLink.wholeRota.title')}</h1>
      </div>
      <h2 className="text-center text-xl font-bold">{range}</h2>
      {showsDepartments && <p className="text-center text-sm font-semibold">{rotaRef.departmentName}</p>}
      {!isPublished && (
        <p className="border-t py-12 text-center text-balance text-muted-foreground">
          {t('staffLink.wholeRota.notPublished', { range })}
        </p>
      )}
      {isPublished && rota.shifts.length === 0 && (
        <p className="border-t py-12 text-center text-balance text-muted-foreground">
          {t('staffLink.wholeRota.nobody')}
        </p>
      )}
      {isPublished && rota.shifts.length > 0 && (
        <>
          <WholeRotaDayNotes days={days} />
          <WholeRotaGrid rota={rota} days={days} timeZone={timeZone} ownId={app.id} />
        </>
      )}
    </main>
  );
}
