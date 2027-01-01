import { useTranslation } from 'react-i18next';
import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';

export function DeletedShiftNote() {
  const { t } = useTranslation();
  const words = t('rota.editShift.deleted');
  return <ShiftWarningsLine warnings={[{ title: words, text: words }]} />;
}
