import type { Shift } from '@rota-ready/shared';
import { Hand } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeepsItsHeight } from '@/features/rota/components/rota-page/rota-grid/keeps-its-height/keeps-its-height';

export function CoverRequestNote({ coverRequest }: { coverRequest: Shift['coverRequest'] }) {
  const { t } = useTranslation();
  const [hadOneWhenOpened] = useState(Boolean(coverRequest));
  if (!hadOneWhenOpened) {
    return null;
  }
  return (
    <KeepsItsHeight>
      {coverRequest && (
        <p className="flex items-start gap-2 text-sm text-needs-cover">
          <Hand aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="wrap-anywhere">
            {coverRequest.reason
              ? t('rota.editShift.needsCover', { reason: coverRequest.reason })
              : t('shiftResponse.needsCover')}
          </span>
        </p>
      )}
    </KeepsItsHeight>
  );
}
