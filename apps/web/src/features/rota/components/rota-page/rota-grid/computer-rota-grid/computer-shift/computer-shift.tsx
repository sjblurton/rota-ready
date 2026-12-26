import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { EditShiftDialog } from '../../edit-shift-dialog/edit-shift-dialog';
import { ComputerShiftButton } from './computer-shift-button/computer-shift-button';
import { ShiftWarningBadges } from '../../shift-warning-badges/shift-warning-badges';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ShiftResponseWithReason } from '@/features/staff-links/components/shift-response-with-reason/shift-response-with-reason';

interface ComputerShiftProps {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
  usualRoleId: string;
  isClosed: boolean;
  showResponses: boolean;
  onAddAnother: (saved: Shift) => void;
}

export function ComputerShift({
  rotaRef,
  shift,
  times,
  usualRoleId,
  isClosed,
  showResponses,
  onAddAnother,
}: ComputerShiftProps) {
  const { t } = useTranslation();
  const focusTargets = useRotaFocusTargets();
  return (
    <div className="flex flex-col items-start gap-1">
      <EditShiftDialog rotaRef={rotaRef} shift={shift} times={times} onAddAnother={onAddAnother}>
        <ComputerShiftButton
          ref={focusTargets.register(shiftButtonId(shift.id))}
          rotaRef={rotaRef}
          shift={shift}
          times={times}
        />
      </EditShiftDialog>
      <ShiftWarningBadges rotaRef={rotaRef} shift={shift} />
      {shift.drafted && <Badge variant="outline">{t('rota.draft.draftedBadge')}</Badge>}
      {shift.roleId !== usualRoleId && <span className="text-xs font-medium wrap-anywhere">{shift.role}</span>}
      {isClosed && <Badge variant="outline">{t('rota.venueClosed')}</Badge>}
      {shift.noCloseTime && (
        <Badge variant="destructive" className="h-auto min-h-5 py-px whitespace-normal">
          {t('rota.noCloseTime')}
        </Badge>
      )}
      {shift.notFollowingClose && <WarningBadge label={t('rota.notFollowingClose')} />}
      {shift.notes && <p className="text-xs wrap-anywhere whitespace-pre-line text-muted-foreground">{shift.notes}</p>}
      {showResponses && (
        <div className="flex flex-wrap items-center gap-1">
          <ShiftResponseWithReason shift={shift} />
          {shift.changed && <Badge variant="secondary">{t(shift.added ? 'rota.added' : 'rota.changed')}</Badge>}
        </div>
      )}
    </div>
  );
}
