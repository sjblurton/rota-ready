import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useEditShiftWarnings, type UseEditShiftWarningsArguments } from './use-edit-shift-warnings';

export function EditShiftWarningNotes(props: UseEditShiftWarningsArguments) {
  const warnings = useEditShiftWarnings(props);
  return <ShiftWarningsLine warnings={warnings} />;
}
