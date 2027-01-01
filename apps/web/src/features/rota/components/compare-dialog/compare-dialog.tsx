import { useSuspenseQuery } from '@tanstack/react-query';
import { ChartNoAxesColumn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { ComparisonView } from './comparison-view/comparison-view';

export function CompareDialog({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));

  if (isManager && !departments.find(({ id }) => id === rotaRef.departmentId)?.canEdit) {
    return null;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant={isPhone ? 'ghost' : 'outline'}
          size={isPhone ? 'default' : 'sm'}
          className={isPhone ? 'h-11 shrink-0 gap-1.5 px-2 font-semibold text-primary' : ''}
        >
          <ChartNoAxesColumn aria-hidden="true" />
          {t('rota.compare.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="wide">
        <ComparisonView rotaRef={rotaRef} />
      </DialogContent>
    </Dialog>
  );
}
