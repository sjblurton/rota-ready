import type { Brief } from './brief.ts';
import { RESULT, SCREEN_SIZE, VERDICT, WHY, type Findings } from './report.ts';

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
