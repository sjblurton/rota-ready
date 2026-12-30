import { SCREEN_SIZE, VERDICT, type Findings } from './report.ts';

type CheckScreenReportArguments = { findings: Findings; screen: number; verdict: string };

export function checkScreenReport({ findings, screen, verdict }: CheckScreenReportArguments) {
  if (verdict === VERDICT.notChecked) {
    return;
  }
  const sizes = new Set(findings.kept.filter((picture) => picture.screen === screen).map((kept) => kept.size));
  if (sizes.size < Object.values(SCREEN_SIZE).length) {
    throw new Error('Not saved: keep a picture of this screen at phone width and at computer width first.');
  }
  if (verdict === VERDICT.hardToUse && findings.problems.every((problem) => problem.screen !== screen)) {
    throw new Error('Not saved: say what made this screen hard to use with report_problem first.');
  }
}

type CheckPictureReportArguments = { findings: Findings; picture: number };

export function checkPictureReport({ findings, picture }: CheckPictureReportArguments) {
  if (!findings.lookedAt.has(picture)) {
    throw new Error(`Not saved: look at picture ${picture} with given_picture first.`);
  }
}
