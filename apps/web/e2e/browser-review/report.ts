import type { Brief } from './brief.ts';

export const VERDICT = { clear: 'clear', hardToUse: 'hard_to_use', notChecked: 'not_checked' } as const;

type Verdict = (typeof VERDICT)[keyof typeof VERDICT];

export const SEVERITY = { worthFixing: 'worth_fixing', small: 'small' } as const;

type Severity = (typeof SEVERITY)[keyof typeof SEVERITY];

export const WHY = {
  lostData: 'lost_data',
  broken: 'broken',
  shownTooMuch: 'shown_too_much',
  missedTicket: 'missed_ticket',
  neededHelp: 'needed_help',
  easeOfUse: 'ease_of_use',
} as const;

export const RESULT = { met: 'met', notMet: 'not_met', notChecked: 'not_checked' } as const;

type Result = (typeof RESULT)[keyof typeof RESULT];

const RESULT_MARKS: Record<Result, string> = {
  [RESULT.met]: '✅',
  [RESULT.notMet]: '⚠️',
  [RESULT.notChecked]: '❔',
};

export const CHECK = {
  oldData: 'old_data',
  failure: 'failure',
  focus: 'focus',
  neighbours: 'neighbours',
  badInput: 'bad_input',
  twoTabs: 'two_tabs',
} as const;

export type Check = (typeof CHECK)[keyof typeof CHECK];

const CHECK_NAMES: Record<Check, string> = {
  [CHECK.oldData]: 'Old data',
  [CHECK.failure]: 'Requests failing and hanging',
  [CHECK.focus]: 'Keyboard focus',
  [CHECK.neighbours]: 'Neighbouring controls',
  [CHECK.badInput]: 'Bad input',
  [CHECK.twoTabs]: 'Two tabs',
};

export const CHECK_RESULT = { held: 'held', broke: 'broke', notChecked: 'not_checked' } as const;

type CheckResult = (typeof CHECK_RESULT)[keyof typeof CHECK_RESULT];

const CHECK_MARKS: Record<CheckResult, string> = {
  [CHECK_RESULT.held]: '✅',
  [CHECK_RESULT.broke]: '⚠️',
  [CHECK_RESULT.notChecked]: '❔',
};

export const TRIED = { fail: 'fail', hang: 'hang', secondTab: 'second_tab', focused: 'focused' } as const;

const ASKED = '**What was asked';
const BREAKING = '**Trying to break it';

const SEVERITY_HEADINGS: Record<Severity, string> = {
  [SEVERITY.worthFixing]: '**Worth fixing**',
  [SEVERITY.small]: '**Small things**',
};

export const SCREEN_SIZE = { phone: 'phone', computer: 'computer' } as const;

export type ScreenSize = (typeof SCREEN_SIZE)[keyof typeof SCREEN_SIZE];

export const VIEWPORTS: Record<ScreenSize, { width: number; height: number }> = {
  [SCREEN_SIZE.phone]: { width: 390, height: 844 },
  [SCREEN_SIZE.computer]: { width: 1280, height: 800 },
};

const PICTURE_WIDTHS: Record<ScreenSize, number> = {
  [SCREEN_SIZE.phone]: 240,
  [SCREEN_SIZE.computer]: 600,
};

const SIZE_STEPS: Record<ScreenSize, string> = {
  [SCREEN_SIZE.phone]: "Use a phone, or narrow the browser window to a phone's width and reload.",
  [SCREEN_SIZE.computer]: 'Use a computer.',
};

const NEVER_REPORTED = 'The reviewer never reported on it.';

type ScreenFinding = { verdict: Verdict; purpose?: string; nextStep?: string; notes: string };

export const PICTURE_TYPE = { png: 'png', gif: 'gif' } as const;

export type PictureType = (typeof PICTURE_TYPE)[keyof typeof PICTURE_TYPE];

type Picture = { file: string; size: ScreenSize; isCut?: boolean };

type Problem = Picture & { severity: Severity; sentence: string; steps: string[]; criterion?: number | undefined };

type PictureFinding = { shows: string; problem?: Omit<Problem, 'severity'> };

export type Findings = {
  screens: Map<number, ScreenFinding>;
  pictures: Map<number, PictureFinding>;
  problems: (Problem & { screen: number; number?: number; isFromBreaking?: boolean })[];
  lookedAt: Set<number>;
  kept: (Picture & { screen: number })[];
  isTicketRead: boolean;
  criteria: Map<number, { result: Result; saw: string }>;
  isBreaking: boolean;
  tried: Set<string>;
  checks: Map<string, { result: CheckResult; saw: string; problem?: number | undefined }>;
};

export function noFindings(): Findings {
  return {
    screens: new Map(),
    pictures: new Map(),
    problems: [],
    lookedAt: new Set(),
    kept: [],
    isTicketRead: false,
    criteria: new Map(),
    isBreaking: false,
    tried: new Set(),
    checks: new Map(),
  };
}

type Checked = { name: string; isChecked: boolean; isFine: boolean; reason: string };

type StatusLineArguments = { checked: Checked; fine: string; wrong: string };

function statusLine({ checked, fine, wrong }: StatusLineArguments) {
  const { name, isChecked, isFine, reason } = checked;
  if (!isChecked) {
    return `❔ **${name}:** not checked. ${reason}`;
  }
  return isFine ? `✅ **${name}:** ${fine}` : `⚠️ **${name}:** ${wrong}`;
}

function checkedScreens({ screens }: Brief, findings: Findings): Checked[] {
  return screens.map(({ screen }, index) => {
    const { verdict, notes } = findings.screens.get(index + 1) ?? {
      verdict: VERDICT.notChecked,
      notes: NEVER_REPORTED,
    };
    const isChecked = verdict !== VERDICT.notChecked;
    return { name: screen, isChecked, isFine: verdict === VERDICT.clear, reason: notes };
  });
}

function checkedPictures({ pictures }: Brief, findings: Findings): Checked[] {
  return pictures.map((_picture, index) => {
    const finding = findings.pictures.get(index + 1);
    return {
      name: `Picture ${index + 1}`,
      isChecked: finding !== undefined,
      isFine: finding?.problem === undefined,
      reason: NEVER_REPORTED,
    };
  });
}

type CountOfArguments = { checked: Checked[]; noun: string; good: boolean; one: string; many: string };

function countOf({ checked, noun, good, one, many }: CountOfArguments) {
  const counted = checked.filter(({ isChecked, isFine }) => isChecked && isFine === good).length;
  const total = `${counted} of ${checked.length} ${noun}${checked.length === 1 ? '' : 's'}`;
  return `${total} ${counted === 1 ? one : many}`;
}

function answersTo({ criteria }: Brief, findings: Findings) {
  return criteria.map((text, index) => {
    const number = index + 1;
    const unreported = { result: RESULT.notChecked, saw: NEVER_REPORTED };
    return { number, text, ...(findings.criteria.get(number) ?? unreported) };
  });
}

type Answer = ReturnType<typeof answersTo>[number];

const missingIn = (answers: Answer[]) => answers.filter(({ result }) => result === RESULT.notMet).length;

const uncheckedIn = (answers: Answer[]) => answers.filter(({ result }) => result === RESULT.notChecked);

const points = (count: number) => (count === 1 ? 'point' : 'points');

function askedSummary(answers: Answer[]) {
  const total = answers.length;
  const missing = missingIn(answers);
  if (missing > 0) {
    const verb = missing === 1 ? 'is' : 'are';
    return [`⚠️ ${ASKED}:** ${missing} of ${total} ${points(total)} ${verb} missing`];
  }
  const met = total - uncheckedIn(answers).length;
  if (met === 0) {
    return [];
  }
  return [`✅ ${ASKED}:** ${met} of ${total} ${points(total)} ${met === 1 ? 'is' : 'are'} there`];
}

function askedLines(answers: Answer[]) {
  const unchecked = uncheckedIn(answers).map(
    ({ number, saw }) => `❔ ${ASKED}, point ${number}:** not checked. ${saw}`,
  );
  return [...askedSummary(answers), ...unchecked];
}

function attemptsAt({ screens, criteria }: Brief, findings: Findings) {
  if (criteria.length === 0) {
    return [];
  }
  return screens.flatMap(({ screen }, index) =>
    Object.values(CHECK).map((check) => {
      const unreported = { result: CHECK_RESULT.notChecked, saw: NEVER_REPORTED };
      return { screen, name: CHECK_NAMES[check], ...(findings.checks.get(`${index + 1}:${check}`) ?? unreported) };
    }),
  );
}

type Attempt = ReturnType<typeof attemptsAt>[number];

const brokeIn = (attempts: Attempt[]) => attempts.filter(({ result }) => result === CHECK_RESULT.broke).length;

const notTriedIn = (attempts: Attempt[]) => attempts.filter(({ result }) => result === CHECK_RESULT.notChecked);

function breakingSummary(attempts: Attempt[]) {
  const total = attempts.length;
  const broke = brokeIn(attempts);
  if (broke > 0) {
    return [`⚠️ ${BREAKING}:** ${broke} of ${total} found a problem`];
  }
  const held = total - notTriedIn(attempts).length;
  return held > 0 ? [`✅ ${BREAKING}:** ${held} of ${total} held up`] : [];
}

function breakingLines(attempts: Attempt[]) {
  const unchecked = notTriedIn(attempts).map(
    ({ screen, name, saw }) => `❔ ${BREAKING}, ${screen}, ${name.toLowerCase()}:** not checked. ${saw}`,
  );
  return [...breakingSummary(attempts), ...unchecked];
}

type HeadlineArguments = {
  title: string;
  screens: Checked[];
  pictures: Checked[];
  answers: Answer[];
  attempts: Attempt[];
};

function headline({ title, screens, pictures, answers, attempts }: HeadlineArguments) {
  const isHard = screens.some(({ isChecked, isFine }) => isChecked && !isFine);
  const verdict = isHard
    ? { good: false, one: 'is hard to use', many: 'are hard to use' }
    : { good: true, one: 'is clear', many: 'are clear' };
  const screenCount = countOf({ checked: screens, noun: 'screen', ...verdict });
  const pictureCount = countOf({
    checked: pictures,
    noun: 'picture',
    good: false,
    one: 'is wrong',
    many: 'are wrong',
  });
  const unmet = missingIn(answers);
  const unchecked = [...screens, ...pictures].filter(({ isChecked }) => !isChecked).length;
  const missed = unchecked + uncheckedIn(answers).length + notTriedIn(attempts).length;
  const broke = brokeIn(attempts);
  const parts = [
    ...(screens.length > 0 ? [screenCount] : []),
    ...(pictures.length > 0 ? [pictureCount] : []),
    ...(unmet > 0 ? [`${unmet} ${points(unmet)} asked for ${unmet === 1 ? 'is' : 'are'} missing`] : []),
    ...(broke > 0 ? [`${broke} ${broke === 1 ? 'attempt' : 'attempts'} to break it found a problem`] : []),
    ...(missed > 0 ? [`${missed} not checked`] : []),
  ];
  return `**${title}: ${parts.join(', ')}**`;
}

function pictureTag({ file, size }: Picture) {
  return `<img src="${file}" alt="On a ${size}" width="${PICTURE_WIDTHS[size]}">`;
}

type FoldedArguments = { summary: string; content: string };

function folded({ summary, content }: FoldedArguments) {
  return `<details><summary>${summary}</summary>\n\n${content}\n\n</details>`;
}

function signInStep({ seed }: Brief) {
  const command = `pnpm dev:seed${seed ? ` ${seed}` : ''}`;
  const email = seed ? `${seed}@seeded.com` : 'dev@seeded.com';
  return `Run \`${command}\` and sign in as \`${email}\` / \`seeded\`.`;
}

function problemItem(brief: Brief, { sentence, size, file, steps, isCut, criterion }: Problem, marker: string) {
  const all = [signInStep(brief), SIZE_STEPS[size], ...steps];
  const numbered = all.map((step, index) => `${index + 1}. ${step}`).join('\n');
  const body = [pictureTag({ file, size }), folded({ summary: 'Try it yourself', content: numbered })].join('\n\n');
  const indent = ' '.repeat(marker.length + 1);
  const indented = body
    .split('\n')
    .map((line) => (line ? `${indent}${line}` : line))
    .join('\n');
  const cut = isCut ? ' (The GIF is cut short.)' : '';
  const missed = criterion === undefined ? '' : ` (Point ${criterion} of what was asked is missing.)`;
  return `${marker} ${sentence}${missed}${cut}\n\n${indented}`;
}

function problemsOf(findings: Findings): Problem[] {
  const wrongPictures = [...findings.pictures.values()].flatMap(({ problem }) =>
    problem ? [{ ...problem, severity: SEVERITY.worthFixing }] : [],
  );
  return [...findings.problems, ...wrongPictures];
}

function problemSections(brief: Brief, findings: Findings) {
  const problems = problemsOf(findings);
  const ordered = Object.values(SEVERITY).flatMap((severity) =>
    problems.filter((problem) => problem.severity === severity),
  );
  return ordered.flatMap((problem, index) => {
    const isFirstOfItsKind = ordered[index - 1]?.severity !== problem.severity;
    const heading = isFirstOfItsKind ? [SEVERITY_HEADINGS[problem.severity]] : [];
    return [...heading, problemItem(brief, problem, `${index + 1}.`)];
  });
}

function screenNotes({ screen }: Brief['screens'][number], number: number, { screens }: Findings) {
  const finding = screens.get(number);
  if (!finding) {
    return [];
  }
  const lines = [
    ...(finding.purpose ? [`- What it is for: ${finding.purpose}`] : []),
    ...(finding.nextStep ? [`- What to do next: ${finding.nextStep}`] : []),
    `- Noticed: ${finding.notes}`,
  ];
  return [`**${screen}**\n\n${lines.join('\n')}`];
}

function pictureNotes({ step }: Brief['pictures'][number], number: number, { pictures }: Findings) {
  const finding = pictures.get(number);
  return finding ? [`**Picture ${number}**\n\n- Step: ${step}\n- Shows: ${finding.shows}`] : [];
}

function askedNotes(answers: Answer[]) {
  const lines = answers
    .filter(({ saw }) => saw !== NEVER_REPORTED)
    .map(({ text, result, saw }) => `- ${RESULT_MARKS[result]} ${text} Saw: ${saw}`);
  return lines.length > 0 ? [`${ASKED}**\n\n${lines.join('\n')}`] : [];
}

function breakingNotes(attempts: Attempt[]) {
  const reported = attempts.filter(({ saw }) => saw !== NEVER_REPORTED);
  const byScreen = [...new Set(reported.map(({ screen }) => screen))].map((screen) => {
    const lines = reported
      .filter((attempt) => attempt.screen === screen)
      .map(({ name, result, saw }) => `- ${CHECK_MARKS[result]} ${name}: ${saw}`);
    return `**${BREAKING.slice(2)}: ${screen}**\n\n${lines.join('\n')}`;
  });
  return byScreen;
}

function everythingTried(brief: Brief, findings: Findings) {
  const used = new Set(problemsOf(findings).map(({ file }) => file));
  const unused = findings.kept.filter(({ file }) => !used.has(file)).map((picture) => pictureTag(picture));
  const content = [
    ...brief.screens.flatMap((screen, index) => screenNotes(screen, index + 1, findings)),
    ...brief.pictures.flatMap((picture, index) => pictureNotes(picture, index + 1, findings)),
    ...askedNotes(answersTo(brief, findings)),
    ...breakingNotes(attemptsAt(brief, findings)),
    ...unused,
  ];
  return content.length > 0 ? [folded({ summary: 'Everything it tried', content: content.join('\n\n') })] : [];
}

export function reportMarkdown(brief: Brief, findings: Findings) {
  const screens = checkedScreens(brief, findings);
  const pictures = checkedPictures(brief, findings);
  const answers = answersTo(brief, findings);
  const attempts = attemptsAt(brief, findings);
  const statuses = [
    ...screens.map((checked) => statusLine({ checked, fine: 'clear', wrong: 'hard to use' })),
    ...pictures.map((checked) => statusLine({ checked, fine: 'shows its step', wrong: 'does not show its step' })),
    ...askedLines(answers),
    ...breakingLines(attempts),
  ];
  const problems = problemSections(brief, findings);
  const isAnyChecked = [...screens, ...pictures].some(({ isChecked }) => isChecked);
  const nothingFound = isAnyChecked && problems.length === 0 ? ['No problems found.'] : [];
  return (
    [
      headline({ title: brief.title, screens, pictures, answers, attempts }),
      statuses.join('\n'),
      ...problems,
      ...nothingFound,
      ...everythingTried(brief, findings),
    ].join('\n\n') + '\n'
  );
}

export function unreportedIn(report: string) {
  return report.split('\n').filter((line) => line.includes(NEVER_REPORTED));
}
