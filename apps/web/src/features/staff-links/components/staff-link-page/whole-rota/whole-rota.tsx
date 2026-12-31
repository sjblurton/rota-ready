import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageLoading } from '@/components/page-loading/page-loading';
import { Button } from '@/shadcn/components/ui/button';
import { useWholeRota, wholeRotaView } from './use-whole-rota/use-whole-rota';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';
import { WholeRotaDayNotes } from './whole-rota-day-notes/whole-rota-day-notes';
import { WholeRotaDepartment } from './whole-rota-department/whole-rota-department';
import { WholeRotaGrid } from './whole-rota-grid/whole-rota-grid';
import { WholeRotaLoadError } from './whole-rota-load-error/whole-rota-load-error';
import { WholeRotaWeek } from './whole-rota-week/whole-rota-week';

interface WholeRotaProps {
  token: string;
  search: WholeRotaSearch;
}

export function WholeRota({ token, search }: WholeRotaProps) {
  const { t } = useTranslation();
  const {
    rota,
    view,
    error,
    tryAgain,
    range,
    days,
    timeZone,
    showsDepartments,
    ownId,
    backToShifts,
    departments,
    departmentId,
    departmentName,
    showPreviousWeek,
    showNextWeek,
    showDepartment,
  } = useWholeRota(token, search);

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
      <WholeRotaWeek range={range} onPrevious={showPreviousWeek} onNext={showNextWeek} />
      <WholeRotaDepartment
        departments={departments}
        departmentId={departmentId}
        departmentName={departmentName}
        showsName={showsDepartments}
        onChoose={showDepartment}
      />
      {view === wholeRotaView.loading && <PageLoading />}
      {view === wholeRotaView.failed && <WholeRotaLoadError error={error} onTryAgain={tryAgain} />}
      {view === wholeRotaView.notPublished && (
        <p className="-mx-(--page-gutter) border-t px-(--page-gutter) py-12 text-center text-balance text-muted-foreground">
          {t('staffLink.wholeRota.notPublished', { range })}
        </p>
      )}
      {view === wholeRotaView.nobody && (
        <p className="-mx-(--page-gutter) border-t px-(--page-gutter) py-12 text-center text-balance text-muted-foreground">
          {t('staffLink.wholeRota.nobody', { range })}
        </p>
      )}
      {rota && view === wholeRotaView.grid && (
        <>
          <WholeRotaDayNotes days={days} />
          <WholeRotaGrid rota={rota} days={days} timeZone={timeZone} ownId={ownId} />
        </>
      )}
    </main>
  );
}
