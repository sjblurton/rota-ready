import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import type { ShiftSummary } from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/delete-shift-dialog/delete-shift-dialog';

export function EditShiftDescription({ summary }: { summary: ShiftSummary }) {
  const { t } = useTranslation();
  const [openedSummary] = useState(summary);
  return <DialogDescription>{t('rota.editShift.description', openedSummary)}</DialogDescription>;
}
