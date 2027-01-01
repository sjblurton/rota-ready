import { useTranslation } from 'react-i18next';
import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useIsDeleted } from '../use-is-deleted/use-is-deleted';
import { useEditShiftWarnings, type UseEditShiftWarningsArguments } from './use-edit-shift-warnings';

export function EditShiftWarningNotes(props: UseEditShiftWarningsArguments) {
  const { t } = useTranslation();
  const warnings = useEditShiftWarnings(props);
  const isDeleted = useIsDeleted(props.rotaRef, props.shift.id);
  const deleted = t('rota.editShift.deleted');
  return <ShiftWarningsLine warnings={isDeleted ? [{ title: deleted, text: deleted }] : warnings} />;
}
