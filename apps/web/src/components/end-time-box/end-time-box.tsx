import { endTimeOptions } from '@rota-ready/shared';
import { useId, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { TimeBox } from '@/components/time-box/time-box';
import { FieldDescription } from '@/shadcn/components/ui/field';

type TimeBoxProps = ComponentProps<typeof TimeBox>;

type EndTimeBoxProps = Pick<TimeBoxProps, 'label' | 'field' | 'markOf' | 'invalid'> & {
  startTime: string;
  errorId: string;
  describeLength: (lengthMinutes: number) => string | null;
  keepsLengthLine?: boolean;
};

function endMarkOf(startTime: string, markOf: TimeBoxProps['markOf']): NonNullable<TimeBoxProps['markOf']> {
  return (time) => (time === startTime ? 'blocked' : (markOf?.(time) ?? 'free'));
}

export function EndTimeBox({ label, startTime, field, markOf, invalid, errorId, ...lengthProps }: EndTimeBoxProps) {
  const { describeLength, keepsLengthLine = false } = lengthProps;
  const { t } = useTranslation();
  const nextDayId = useId();
  const chosen = endTimeOptions(startTime).find((option) => option.time === field.value);
  const length = chosen?.lengthMinutes == null ? null : describeLength(chosen.lengthMinutes);

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <TimeBox
          label={label}
          field={field}
          markOf={endMarkOf(startTime, markOf)}
          runsFrom={startTime || undefined}
          invalid={invalid}
          describedBy={chosen?.nextDay ? `${errorId} ${nextDayId}` : errorId}
        />
        {chosen?.nextDay && (
          <span id={nextDayId} className="text-sm font-medium text-primary">
            {t('rota.shift.nextDay')}
          </span>
        )}
      </div>
      {(length || keepsLengthLine) && <FieldDescription>{length ?? <br />}</FieldDescription>}
    </>
  );
}
