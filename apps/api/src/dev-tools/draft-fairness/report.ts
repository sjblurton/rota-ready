import { formatLocalDate } from '@rota-ready/shared';
import { dollars, costOfTokens } from '#src/dev-tools/draft-cost/draft-cost.js';
import type { TokensUsed } from '#src/lib/answer-model.js';
import type { BigDayFigures, PersonFigures } from './figures.js';

export interface DraftResult {
  run: number;
  rota: string[];
  skipped: string[];
  figures: PersonFigures[];
  bigDays: BigDayFigures[];
  shiftNeedsFilled: number;
  shiftNeedsWanted: number;
  tokens: TokensUsed;
}

const signed = (hours: number) => `${hours > 0 ? '+' : ''}${String(Math.round(hours * 10) / 10)}`;

const overText = (hours: number | null) => (hours === null ? '-' : signed(hours));

const yesNo = (isWorking: boolean) => (isWorking ? 'yes' : 'no');

function table(rows: string[][]) {
  const widths = (rows[0] ?? []).map((_, column) => Math.max(...rows.map((row) => row[column]?.length ?? 0)));
  return rows.map((row) =>
    row
      .map((cell, column) => cell.padEnd(widths[column] ?? 0))
      .join('  ')
      .trimEnd(),
  );
}

const PERSON_HEADINGS = [
  'Person',
  'Hours/Target',
  'Over',
  'Last Week',
  '4 Weeks avg',
  'Time given back',
  'Sat (of 4)',
  'Sun (of 4)',
  'Late (4 Weeks)',
  'Days in a row',
];

function personRow(person: PersonFigures) {
  return [
    person.name,
    `${String(person.hours)}/${person.targetHours === null ? '-' : String(person.targetHours)}`,
    overText(person.overTarget),
    overText(person.lastWeekOverTarget),
    overText(person.averageOverTargetBefore),
    person.givenBack ?? '-',
    `${yesNo(person.worksSaturday)} (${String(person.saturdaysBefore)})`,
    `${yesNo(person.worksSunday)} (${String(person.sundaysBefore)})`,
    `${String(person.lateShifts)} (${String(person.lateShiftsBefore)})`,
    String(person.longestRun),
  ];
}

function bigDayLines({ day, lastDay, people }: BigDayFigures) {
  const names = (isWanted: (person: BigDayFigures['people'][number]) => boolean) =>
    people
      .filter(isWanted)
      .map(({ name }) => name)
      .join(', ') || 'nobody';
  const last = lastDay ? `${lastDay.title} (${formatLocalDate(lastDay.date, { withYear: true })})` : 'none on record';
  return [
    `${day.title}: works it: ${names(({ works }) => works)}`,
    `  Last big day, ${last}: ${names(({ workedLast }) => workedLast)}`,
    `  Works both: ${names(({ works, workedLast }) => works && workedLast)}`,
  ];
}

export function draftReport({ run, rota, skipped, figures, bigDays, tokens, ...needs }: DraftResult) {
  return [
    `### Draft ${String(run)}`,
    '',
    '```',
    ...table([PERSON_HEADINGS, ...figures.map(personRow)]),
    '',
    ...bigDays.flatMap(bigDayLines),
    `Shift Needs filled: ${String(needs.shiftNeedsFilled)} of ${String(needs.shiftNeedsWanted)}`,
    `Shifts added ${String(rota.length)}, skipped ${String(skipped.length)}`,
    `Cost ${dollars(costOfTokens(tokens))} (${String(tokens.inputTokens)} in, ${String(tokens.outputTokens)} out, ${String(tokens.cacheReadTokens)} cache read, ${String(tokens.cacheWriteTokens)} cache write)`,
    '',
    'Drafted Rota:',
    ...(rota.length > 0 ? rota : ['(no Shifts)']),
    ...(skipped.length > 0 ? ['', 'Skipped:', ...skipped] : []),
    '```',
  ].join('\n');
}

function tallyOf(values: string[]) {
  return [...Map.groupBy(values, (value) => value)]
    .map(([value, same]) => `${value} x${String(same.length)}`)
    .join(', ');
}

const shareOf = (flags: boolean[]) => `${String(flags.filter(Boolean).length)}/${String(flags.length)}`;

type SummaryRowArguments = { name: string; results: DraftResult[] };

function summaryRow({ name, results }: SummaryRowArguments) {
  const drafts = results.flatMap((result) => result.figures.filter((person) => person.name === name));
  const onBigDays = results.flatMap(({ bigDays }) =>
    bigDays.flatMap(({ people }) => people.filter((person) => person.name === name)),
  );
  return [
    name,
    overText(drafts[0]?.lastWeekOverTarget ?? null),
    drafts.map(({ overTarget }) => overText(overTarget)).join(' '),
    tallyOf(drafts.map(({ givenBack }) => givenBack ?? '-')),
    shareOf(drafts.map(({ worksSaturday }) => worksSaturday)),
    shareOf(drafts.map(({ worksSunday }) => worksSunday)),
    drafts.map(({ lateShifts }) => String(lateShifts)).join(' '),
    drafts.map(({ longestRun }) => String(longestRun)).join(' '),
    ...(onBigDays.length > 0 ? [shareOf(onBigDays.map(({ works }) => works))] : []),
  ];
}

export function summaryReport(results: DraftResult[]) {
  const [first] = results;
  const headings = [
    'Person',
    'Last Week',
    'Over target, per draft',
    'Time given back',
    'Saturday',
    'Sunday',
    'Late, per draft',
    'Days in a row',
    ...(first?.bigDays.map(({ day }) => day.title) ?? []),
  ];
  const rows = first?.figures.map(({ name }) => summaryRow({ name, results })) ?? [];
  const cost = results.reduce((total, { tokens }) => total + costOfTokens(tokens), 0);
  return [
    `### All ${String(results.length)} drafts together`,
    '',
    '```',
    ...table([headings, ...rows]),
    '',
    `Shift Needs filled: ${results.map((result) => `${String(result.shiftNeedsFilled)}/${String(result.shiftNeedsWanted)}`).join(' ')}`,
    `Total cost ${dollars(cost)}`,
    '```',
  ].join('\n');
}
