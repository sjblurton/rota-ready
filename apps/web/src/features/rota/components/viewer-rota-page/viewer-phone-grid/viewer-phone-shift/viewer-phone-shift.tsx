import { formatLocalDate, localDateOf, type ViewedShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { PhoneShiftButton } from '@/features/rota/components/phone-shift-button/phone-shift-button';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';
import { useViewedShiftMarks } from './use-viewed-shift-marks/use-viewed-shift-marks';

interface ViewerPhoneShiftProps {
  shift: ViewedShift;
  staffMemberName: string;
  timeZone: string;
}

export function ViewerPhoneShift({ shift, staffMemberName, timeZone }: ViewerPhoneShiftProps) {
  const { t } = useTranslation();
  const { times } = useShiftTimesFormat(timeZone);
  const marks = useViewedShiftMarks({ shift, timeZone });
  const summary = {
    name: staffMemberName,
    day: formatLocalDate(localDateOf(new Date(shift.startsAt), timeZone)),
    times: times(shift),
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <PhoneShiftButton shift={shift} label={t('rota.viewer.shiftLabel', summary)} marks={marks} />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rota.viewer.shiftTitle')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <dl className="flex flex-col gap-3 text-sm">
            {shift.role && (
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground">{t('rota.viewer.role')}</dt>
                <dd>{shift.role}</dd>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">{t('rota.viewer.reply')}</dt>
              <dd>
                <ShiftResponseBadge response={shift.response} started={shift.started} />
              </dd>
            </div>
          </dl>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
