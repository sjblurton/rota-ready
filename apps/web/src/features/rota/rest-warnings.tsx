import {
  DAILY_REST_HOURS,
  WEEKLY_REST_HOURS,
  formatDate,
  otherShiftComes,
  restRule,
  type RestWarning,
} from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/shift-times-format';

type DailyRestWarning = Extract<RestWarning, { rule: typeof restRule.daily_rest }>;
type WeeklyRestWarning = Extract<RestWarning, { rule: typeof restRule.weekly_rest }>;

const MINUTES_PER_HOUR = 60;

export function dailyRestWarningsOn(restWarnings: RestWarning[], shiftId: string): DailyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.daily_rest && warning.shiftId === shiftId ? [warning] : [],
  );
}

export function weeklyRestWarningsOf(restWarnings: RestWarning[], staffMemberId: string): WeeklyRestWarning[] {
  return restWarnings.flatMap((warning) =>
    warning.rule === restRule.weekly_rest && warning.staffMemberId === staffMemberId ? [warning] : [],
  );
}

function useRestDuration() {
  const { t } = useTranslation();
  return (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    return minutes === 0
      ? t('rota.restWarning.hours', { hours })
      : t('rota.restWarning.hoursAndMinutes', { hours, minutes });
  };
}

function useDailyRestSentence(timeZone: string) {
  const { t } = useTranslation();
  const restDuration = useRestDuration();
  const shiftTimes = useShiftTimesFormat(timeZone);
  return (warning: DailyRestWarning) => {
    const { otherShift } = warning;
    const values = {
      rest: restDuration(warning.restMinutes),
      day: formatDate(new Date(otherShift.startsAt), { timeZone }),
      times: shiftTimes.times(otherShift),
    };
    const comesBefore = warning.otherShiftComes === otherShiftComes.before;
    return otherShift.department === null
      ? t(comesBefore ? 'rota.restWarning.before' : 'rota.restWarning.after', values)
      : t(comesBefore ? 'rota.restWarning.beforeInDepartment' : 'rota.restWarning.afterInDepartment', {
          ...values,
          department: otherShift.department,
        });
  };
}

export function RestBadge({ describedBy }: { describedBy?: string }) {
  const { t } = useTranslation();
  return (
    <Badge
      variant="outline"
      className="border-warning-border bg-warning text-warning-foreground"
      aria-describedby={describedBy}
    >
      <TriangleAlert aria-hidden="true" />
      {t('rota.restWarning.badge')}
    </Badge>
  );
}

export function useShiftRestWarnings(rotaRef: RotaRef, shiftId: string) {
  const { restWarnings, timeZone } = useRotaWeek(rotaRef);
  const dailyRestSentence = useDailyRestSentence(timeZone);
  const id = useId();
  const sentences = dailyRestWarningsOn(restWarnings, shiftId).map((warning, index) => ({
    id: `${id}-${index}`,
    text: dailyRestSentence(warning),
  }));
  return {
    sentences,
    describedBy: sentences.length > 0 ? sentences.map((sentence) => sentence.id).join(' ') : undefined,
  };
}

type RestSentence = ReturnType<typeof useShiftRestWarnings>['sentences'][number];

export function ShiftRestDescriptions({ sentences }: { sentences: RestSentence[] }) {
  return sentences.map((sentence) => (
    <span key={sentence.id} id={sentence.id} hidden>
      {sentence.text}
    </span>
  ));
}

export function ShiftRestWarningNotes({ sentences }: { sentences: RestSentence[] }) {
  if (sentences.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {sentences.map((sentence) => (
        <li
          key={sentence.id}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {sentence.text}
        </li>
      ))}
    </ul>
  );
}

export function WeeklyRestBadge({ longestRestMinutes }: { longestRestMinutes: number }) {
  const { t } = useTranslation();
  const restDuration = useRestDuration();
  const id = useId();
  return (
    <>
      <RestBadge describedBy={id} />
      <span id={id} hidden>
        {t('rota.restWarning.weekly', { weeklyRestHours: WEEKLY_REST_HOURS, rest: restDuration(longestRestMinutes) })}
      </span>
    </>
  );
}

export function shiftButtonId(shiftId: string) {
  return `shift-${shiftId}`;
}

export function rotaRowNameId(staffMemberId: string) {
  return `rota-row-${staffMemberId}`;
}

function moveFocusTo(elementId: string) {
  const target = document.getElementById(elementId);
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
}

interface RestWarningLine {
  key: string;
  targetId: string;
  text: string;
}

function useRestWarningLines(rotaRef: RotaRef): RestWarningLine[] {
  const { t } = useTranslation();
  const { restWarnings, shifts, staffMembers, staffMembersOnRota, timeZone } = useRotaWeek(rotaRef);
  const restDuration = useRestDuration();
  const shiftTimes = useShiftTimesFormat(timeZone);
  const nameOf = (staffMemberId: string) => staffMembers.find(({ id }) => id === staffMemberId)?.name ?? '';
  const rowOrder = (staffMemberId: string) => staffMembersOnRota.findIndex(({ id }) => id === staffMemberId);
  const shiftOn = (shift: { startsAt: string; endsAt: string; untilClose: boolean; department: string | null }) => {
    const values = { day: formatDate(new Date(shift.startsAt), { timeZone }), times: shiftTimes.times(shift) };
    return shift.department === null
      ? t('rota.restWarning.lineShift', values)
      : t('rota.restWarning.lineShiftInDepartment', { ...values, department: shift.department });
  };
  const lines = restWarnings.flatMap((warning) => {
    if (warning.rule === restRule.weekly_rest) {
      return [
        {
          key: `${warning.rule}-${warning.staffMemberId}`,
          targetId: rotaRowNameId(warning.staffMemberId),
          order: [rowOrder(warning.staffMemberId), 0] as const,
          text: t('rota.restWarning.lineWeekly', {
            name: nameOf(warning.staffMemberId),
            rest: restDuration(warning.longestRestMinutes),
            weeklyRestHours: WEEKLY_REST_HOURS,
          }),
        },
      ];
    }
    const shift = shifts.find(({ id }) => id === warning.shiftId);
    if (!shift) return [];
    const warned = shiftOn({ ...shift, department: null });
    const other = shiftOn(warning.otherShift);
    const comesBefore = warning.otherShiftComes === otherShiftComes.before;
    return [
      {
        key: `${warning.rule}-${warning.shiftId}-${warning.otherShiftComes}`,
        targetId: shiftButtonId(warning.shiftId),
        order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()] as const,
        text: t('rota.restWarning.lineDaily', {
          name: nameOf(shift.staffMemberId),
          rest: restDuration(warning.restMinutes),
          earlier: comesBefore ? other : warned,
          later: comesBefore ? warned : other,
        }),
      },
    ];
  });
  return lines
    .toSorted((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map(({ key, targetId, text }) => ({ key, targetId, text }));
}

export function RestWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const lines = useRestWarningLines(rotaRef);
  const hasWarnings = lines.length > 0;
  return (
    <div
      className={
        hasWarnings
          ? 'flex flex-col gap-2 rounded-sm border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground'
          : undefined
      }
    >
      <div role="status">
        {hasWarnings && (
          <p className="flex items-start gap-2">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {t('rota.restWarning.summary', {
                count: lines.length,
                dailyRestHours: DAILY_REST_HOURS,
                weeklyRestHours: WEEKLY_REST_HOURS,
              })}
            </span>
          </p>
        )}
      </div>
      {hasWarnings && (
        <ul aria-label={t('rota.restWarning.listLabel')} className="flex flex-col items-start gap-1 pl-6">
          {lines.map((line) => (
            <li key={line.key}>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-left font-normal whitespace-normal text-warning-foreground"
                onClick={() => moveFocusTo(line.targetId)}
              >
                {line.text}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
