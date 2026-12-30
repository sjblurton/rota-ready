import type { Brief } from './brief.ts';

export const VERDICTS = {
  clear: 'Clear',
  hard_to_use: 'Hard to use',
  not_checked: 'Not checked',
} as const;

export const SCREEN_SIZES = {
  phone: { width: 390, height: 844 },
  computer: { width: 1280, height: 800 },
} as const;

export type ScreenSize = keyof typeof SCREEN_SIZES;

type ScreenFinding = {
  verdict: keyof typeof VERDICTS;
  purpose?: string;
  nextStep?: string;
  notes: string;
};

type PictureFinding = { matches: boolean; shows: string };

export type Findings = {
  screens: Map<number, ScreenFinding>;
  pictures: Map<number, PictureFinding>;
  kept: { screen: number; size: ScreenSize; file: string }[];
};

export function noFindings(): Findings {
  return { screens: new Map(), pictures: new Map(), kept: [] };
}

function screenSection({ screen }: Brief['screens'][number], number: number, { screens, kept }: Findings) {
  const finding = screens.get(number) ?? { verdict: 'not_checked', notes: 'The reviewer never reported on it.' };
  const images = kept
    .filter((picture) => picture.screen === number)
    .map(({ size, file }) => `![screen ${number}, ${size}](${file})`);
  return [
    `### ${number}. ${screen}: ${VERDICTS[finding.verdict]}`,
    ...(finding.purpose ? [`- What it is for: ${finding.purpose}`] : []),
    ...(finding.nextStep ? [`- What to do next: ${finding.nextStep}`] : []),
    `- Noticed: ${finding.notes}`,
    ...images,
  ].join('\n');
}

function pictureLine({ step }: Brief['pictures'][number], number: number, { pictures }: Findings) {
  const finding = pictures.get(number);
  if (!finding) {
    return `${number}. **Not checked.** Step: ${step}`;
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
