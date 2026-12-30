import type { Brief } from './brief.ts';

export const VERDICT = { clear: 'clear', hardToUse: 'hard_to_use', notChecked: 'not_checked' } as const;

export type Verdict = (typeof VERDICT)[keyof typeof VERDICT];

const VERDICT_TITLES: Record<Verdict, string> = {
  [VERDICT.clear]: 'Clear',
  [VERDICT.hardToUse]: 'Hard to use',
  [VERDICT.notChecked]: 'Not checked',
};

export const SCREEN_SIZE = { phone: 'phone', computer: 'computer' } as const;

export type ScreenSize = (typeof SCREEN_SIZE)[keyof typeof SCREEN_SIZE];

export const VIEWPORTS: Record<ScreenSize, { width: number; height: number }> = {
  [SCREEN_SIZE.phone]: { width: 390, height: 844 },
  [SCREEN_SIZE.computer]: { width: 1280, height: 800 },
};

const NEVER_REPORTED = 'The reviewer never reported on it.';

type ScreenFinding = {
  verdict: Verdict;
  purpose?: string;
  nextStep?: string;
  notes: string;
};

type PictureFinding = { matches: boolean; shows: string };

type Findings = {
  screens: Map<number, ScreenFinding>;
  pictures: Map<number, PictureFinding>;
  kept: { screen: number; size: ScreenSize; file: string }[];
};

export function noFindings(): Findings {
  return { screens: new Map(), pictures: new Map(), kept: [] };
}

function screenSection({ screen }: Brief['screens'][number], number: number, { screens, kept }: Findings) {
  const finding = screens.get(number) ?? { verdict: VERDICT.notChecked, notes: NEVER_REPORTED };
  const images = kept
    .filter((picture) => picture.screen === number)
    .map(({ size, file }) => `![screen ${number}, ${size}](${file})`);
  return [
    `### ${number}. ${screen}: ${VERDICT_TITLES[finding.verdict]}`,
    ...(finding.purpose ? [`- What it is for: ${finding.purpose}`] : []),
    ...(finding.nextStep ? [`- What to do next: ${finding.nextStep}`] : []),
    `- Noticed: ${finding.notes}`,
    ...images,
  ].join('\n');
}

function pictureLine({ step }: Brief['pictures'][number], number: number, { pictures }: Findings) {
  const finding = pictures.get(number);
  if (!finding) {
    return `${number}. **${VERDICT_TITLES[VERDICT.notChecked]}.** Step: ${step} ${NEVER_REPORTED}`;
  }
  const verdict = finding.matches ? 'Shows its step' : 'Does not show its step';
  return `${number}. **${verdict}.** Step: ${step} ${finding.shows}`;
}

export function reportMarkdown(brief: Brief, findings: Findings) {
  const screens = brief.screens.map((screen, index) => screenSection(screen, index + 1, findings));
  const pictures = brief.pictures.map((picture, index) => pictureLine(picture, index + 1, findings));
  return (
    [
      '## Browser review, quick look',
      ...screens,
      ...(pictures.length > 0 ? ['### Committed pictures', pictures.join('\n')] : []),
    ].join('\n\n') + '\n'
  );
}

export function unreportedIn(report: string) {
  return report.split('\n').filter((line) => line.includes(NEVER_REPORTED));
}
