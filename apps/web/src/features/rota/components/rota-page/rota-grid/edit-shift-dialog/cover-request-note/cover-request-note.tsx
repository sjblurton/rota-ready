import { Hand } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function CoverRequestNote({ reason }: { reason: string | null }) {
  const { t } = useTranslation();
  return (
    <p className="flex items-start gap-2 text-sm text-needs-cover">
      <Hand aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="wrap-anywhere">
        {reason ? t('rota.editShift.needsCover', { reason }) : t('shiftResponse.needsCover')}
      </span>
    </p>
  );
}
