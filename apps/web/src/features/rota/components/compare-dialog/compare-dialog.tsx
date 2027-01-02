import { ChartNoAxesColumn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useCompareDialog } from './use-compare-dialog';
import { ComparisonView } from './comparison-view/comparison-view';

export function CompareDialog({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { isPhone, isOffered } = useCompareDialog(rotaRef);

  if (!isOffered) {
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
