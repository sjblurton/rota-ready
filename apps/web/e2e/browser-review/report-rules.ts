import { LOOK, type Brief } from './brief.ts';
import { CHECK, CHECK_RESULT, SCREEN_SIZE, TRIED, VERDICT, type Check, type Findings } from './report.ts';

type CheckScreenReportArguments = { findings: Findings; screen: number; verdict: string };

export function checkScreenReport({ findings, screen, verdict }: CheckScreenReportArguments) {
  if (findings.isBreaking) {
    throw new Error('Not saved: the first try is written down, so a screen keeps the report it has.');
  }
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

type CheckExpectationArguments = { brief: Brief; findings: Findings; expecting?: string | undefined };

export function checkExpectation({ brief, findings, expecting }: CheckExpectationArguments) {
  const isBlind = brief.look === LOOK.full && !findings.isBreaking;
  if (isBlind && !expecting?.trim()) {
    throw new Error('Not clicked: say in expecting where you expect the control to be and what you expect to happen.');
  }
}

type CheckBreakingStartsArguments = { brief: Brief; findings: Findings };

export function checkBreakingStarts({ brief, findings }: CheckBreakingStartsArguments) {
  if (brief.look !== LOOK.full) {
    throw new Error('This is a quick look, so nothing is broken on purpose.');
  }
  const waiting = brief.screens.map((_screen, index) => index + 1).filter((number) => !findings.screens.has(number));
  if (waiting.length > 0) {
    throw new Error(`Not yet: report every screen with report_screen. Still to report: ${waiting.join(', ')}.`);
  }
}

export function checkIsBreaking({ isBreaking }: Findings) {
  if (!isBreaking) {
    throw new Error('Not yet: call start_breaking first.');
  }
}

const NEEDED_TRIES: Partial<Record<Check, { tries: string[]; how: string }>> = {
  [CHECK.failure]: { tries: [TRIED.fail, TRIED.hang], how: 'break_requests, once to fail and once to hang' },
  [CHECK.twoTabs]: { tries: [TRIED.secondTab], how: 'open_tab' },
  [CHECK.focus]: { tries: [TRIED.focused], how: 'focused' },
};

type CheckAttemptReportArguments = {
  findings: Findings;
  screen: number;
  check: Check;
  result: string;
  problem?: number | undefined;
  isBroken: boolean;
};

function checkNamesItsProblem({ findings, screen, problem }: CheckAttemptReportArguments) {
  const named = findings.problems.find((one) => one.number === problem);
  if (problem === undefined || !named?.isFromBreaking || named.screen !== screen) {
    throw new Error(
      'Not saved: give in problem the number of a problem of this screen that you reported with report_problem since start_breaking.',
    );
  }
}

function checkWasTried({ findings, screen, check }: CheckAttemptReportArguments) {
  const needed = NEEDED_TRIES[check];
  if (needed && needed.tries.some((tried) => !findings.tried.has(`${screen}:${tried}`))) {
    throw new Error(`Not saved: try it on this screen first, with ${needed.how}. Or report it not_checked.`);
  }
}

export function checkAttemptReport(report: CheckAttemptReportArguments) {
  const { findings, check, result, isBroken } = report;
  checkIsBreaking(findings);
  if (isBroken && check !== CHECK.failure) {
    throw new Error('Not saved: requests are still failing or hanging. Call mend_requests first.');
  }
  if (result === CHECK_RESULT.notChecked) {
    return;
  }
  checkWasTried(report);
  if (result === CHECK_RESULT.broke) {
    checkNamesItsProblem(report);
  }
}
