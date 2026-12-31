import type { Brief } from './brief.ts';
import { CHECK, CHECK_RESULT, RESULT, SCREEN_SIZE, TRIED, VERDICT, WHY, type Check, type Findings } from './report.ts';

type CheckScreenReportArguments = { findings: Findings; screen: number; verdict: string };

export function checkScreenReport({ findings, screen, verdict }: CheckScreenReportArguments) {
  if (findings.isTicketRead) {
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
  const isBlind = brief.criteria.length > 0 && !findings.isTicketRead;
  if (isBlind && !expecting?.trim()) {
    throw new Error('Not clicked: say in expecting where you expect the control to be and what you expect to happen.');
  }
}

type CheckTicketReadArguments = { brief: Brief; findings: Findings };

export function checkTicketRead({ brief, findings }: CheckTicketReadArguments) {
  if (brief.criteria.length === 0) {
    throw new Error('This is a quick look, so there is no ticket to read.');
  }
  const waiting = brief.screens.map((_screen, index) => index + 1).filter((number) => !findings.screens.has(number));
  if (waiting.length > 0) {
    throw new Error(`Report every screen first with report_screen. Still to report: ${waiting.join(', ')}.`);
  }
}

function checkNoPointNamed(criterion: number | undefined) {
  if (criterion !== undefined) {
    throw new Error('Not saved: criterion is only for missed_ticket. Leave it out.');
  }
}

function checkPointExists({ criteria }: Brief, criterion: number) {
  if (criterion > criteria.length) {
    throw new Error(`There is no point ${criterion}.`);
  }
}

function checkIsRead({ isTicketRead }: Findings) {
  if (!isTicketRead) {
    throw new Error('Not saved: read what was asked for with read_ticket first.');
  }
}

type CheckProblemArguments = { brief: Brief; findings: Findings; why: string; criterion?: number | undefined };

export function checkProblem({ brief, findings, why, criterion }: CheckProblemArguments) {
  if (why !== WHY.missedTicket) {
    checkNoPointNamed(criterion);
    return;
  }
  checkIsRead(findings);
  if (criterion === undefined) {
    throw new Error('Not saved: say in criterion which point of the ticket is missing.');
  }
  checkPointExists(brief, criterion);
}

type CheckCriterionReportArguments = {
  brief: Brief;
  findings: Findings;
  criterion: number;
  result: string;
  isWithdrawing: boolean;
};

export function checkCriterionReport(report: CheckCriterionReportArguments) {
  const { brief, findings, criterion, result, isWithdrawing } = report;
  checkIsRead(findings);
  checkPointExists(brief, criterion);
  const isCalledMissing = findings.problems.some((problem) => problem.criterion === criterion);
  if (!isCalledMissing && result === RESULT.notMet) {
    throw new Error('Not saved: say what is missing with report_problem first, giving this point in criterion.');
  }
  if (!isWithdrawing && isCalledMissing && result !== RESULT.notMet) {
    throw new Error(
      `Not saved: a problem says point ${criterion} is missing. If you have found it since, send this again with withdraw_problem true, and that problem is taken out of the report.`,
    );
  }
}

export function checkBreakingStarts({ brief, findings }: CheckTicketReadArguments) {
  if (brief.criteria.length === 0) {
    throw new Error('This is a quick look, so nothing is broken on purpose.');
  }
  if (!findings.isTicketRead) {
    throw new Error('Not yet: try every screen, then read what was asked for with read_ticket.');
  }
  const waiting = brief.criteria.map((_text, index) => index + 1).filter((point) => !findings.criteria.has(point));
  if (waiting.length > 0) {
    throw new Error(`Not yet: report every point with report_criterion. Still to report: ${waiting.join(', ')}.`);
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
