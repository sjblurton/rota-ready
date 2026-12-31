import type { Brief } from './brief.ts';
import { text, tool, type Tool } from './mcp-server.ts';
import {
  checkAttemptReport,
  checkBreakingStarts,
  checkCriterionReport,
  checkProblem,
  checkScreenReport,
  checkTicketRead,
} from './report-rules.ts';
import { CHECK, CHECK_RESULT, RESULT, VERDICT, WHY, type Findings, PICTURE_TYPE } from './report.ts';
import {
  noInput,
  reportCheckInput,
  reportCriterionInput,
  reportProblemInput,
  reportScreenInput,
} from './tool-inputs.ts';
import type { ToolName } from './tool-names.ts';
import { listed } from './listed.ts';

type ReportToolsArguments = {
  brief: Brief;
  findings: Findings;
  checklist: string;
  isBroken: () => boolean;
  onSaved: () => void;
};

export function reportTools(given: ReportToolsArguments): Tool<ToolName>[] {
  const { brief, findings, checklist, isBroken, onSaved } = given;

  function saved() {
    onSaved();
    return Promise.resolve([text('Saved.')]);
  }

  function forgetAttemptsWithoutProblem() {
    const numbers = new Set(findings.problems.map((problem) => problem.number));
    const orphaned = [...findings.checks].filter(([, { problem }]) => problem !== undefined && !numbers.has(problem));
    return orphaned.map(([key]) => {
      findings.checks.delete(key);
      const [screen = '', check = ''] = key.split(':', 2);
      return `${check} on screen ${screen}`;
    });
  }

  return [
    tool({
      name: 'report_screen',
      description: `Report one screen. verdict is "${VERDICT.clear}", "${VERDICT.hardToUse}" or "${VERDICT.notChecked}". For a screen you could not reach, use "${VERDICT.notChecked}", say in notes how far you got, and leave purpose and next_step out.`,
      input: reportScreenInput,
      call: ({ screen, ...finding }) => {
        listed(brief.screens, screen, 'screen');
        checkScreenReport({ findings, screen, verdict: finding.verdict });
        findings.screens.set(screen, finding);
        return saved();
      },
    }),
    tool({
      name: 'report_problem',
      description: `Report one problem, one call each. sentence: one plain sentence. why: "${WHY.lostData}" when something typed or saved was lost, "${WHY.broken}" when something did not work or you thought it was broken, "${WHY.shownTooMuch}" when it shows somebody what they should not see, "${WHY.neededHelp}" when you could not go on without Help or what was asked for, "${WHY.missedTicket}" when a point of the ticket is missing (give its number in criterion), and "${WHY.easeOfUse}" for everything else. picture: the number keep_picture gave for a picture of this screen and size that shows it. steps: how somebody signed in to a freshly set up app sees it for themselves. moves: true when it can only be seen as something happens, such as a jump, a flicker, a spinner or a message that goes; its picture must then be a GIF from stop_recording.`,
      input: reportProblemInput,
      call: ({ picture, screen, why, moves, ...problem }) => {
        const kept = listed(findings.kept, picture, 'kept picture');
        if (kept.screen !== screen || kept.size !== problem.size) {
          throw new Error(`Not saved: picture ${picture} is of screen ${kept.screen} on a ${kept.size}.`);
        }
        if (moves && !kept.file.endsWith(`.${PICTURE_TYPE.gif}`)) {
          throw new Error('Not saved: it moves, so record it with start_recording and stop_recording, and use that.');
        }
        checkProblem({ brief, findings, why, criterion: problem.criterion });
        const number = Math.max(0, ...findings.problems.map((one) => one.number ?? 0)) + 1;
        const isFromBreaking = findings.isBreaking;
        const cut = kept.isCut && { isCut: true };
        findings.problems.push({ ...problem, screen, file: kept.file, number, isFromBreaking, ...cut });
        const numbered = `Saved as problem ${number}.`;
        const { criterion } = problem;
        const answer = criterion === undefined ? undefined : findings.criteria.get(criterion);
        if (criterion === undefined || answer === undefined || answer.result === RESULT.notMet) {
          onSaved();
          return Promise.resolve([text(numbered)]);
        }
        findings.criteria.delete(criterion);
        onSaved();
        return Promise.resolve([text(`${numbered} Now report point ${criterion} again with report_criterion.`)]);
      },
    }),
    tool({
      name: 'read_ticket',
      description:
        'In a full test, read what was asked for, as numbered points. It is refused until every screen has been reported, and after it a screen cannot be reported again.',
      input: noInput,
      call: () => {
        checkTicketRead({ brief, findings });
        findings.isTicketRead = true;
        const numbered = brief.criteria.map((criterion, index) => `${index + 1}. ${criterion}`);
        return Promise.resolve([text(numbered.join('\n'))]);
      },
    }),
    tool({
      name: 'report_criterion',
      description: `Report one point of the ticket, after read_ticket. result is "${RESULT.met}", "${RESULT.notMet}" (report the problem first) or "${RESULT.notChecked}". saw: in one sentence, what you did and saw, or why it cannot be checked in the app.`,
      input: reportCriterionInput,
      call: ({ criterion, withdraw_problem: isWithdrawing, ...answer }) => {
        checkCriterionReport({ brief, findings, criterion, result: answer.result, isWithdrawing });
        let forgotten: string[] = [];
        if (answer.result !== RESULT.notMet) {
          findings.problems = findings.problems.filter((problem) => problem.criterion !== criterion);
          forgotten = forgetAttemptsWithoutProblem();
        }
        findings.criteria.set(criterion, answer);
        if (forgotten.length === 0) {
          return saved();
        }
        onSaved();
        const again = `Now report these attempts again with report_check: ${forgotten.join(', ')}.`;
        return Promise.resolve([text(`Saved. ${again}`)]);
      },
    }),
    tool({
      name: 'start_breaking',
      description:
        'In a full test, once every screen and point is reported: get the list of things to try to break it with, and unlock paste, double_click, open_tab, switch_tab, break_requests, focused and report_check.',
      input: noInput,
      call: () => {
        checkBreakingStarts({ brief, findings });
        findings.isBreaking = true;
        return Promise.resolve([text(checklist)]);
      },
    }),
    tool({
      name: 'report_check',
      description: `Report one of the six attempts on one screen, after start_breaking: check is "${Object.values(CHECK).join('", "')}". result is "${CHECK_RESULT.held}", "${CHECK_RESULT.broke}" (report the problem first) or "${CHECK_RESULT.notChecked}". saw: in one or two sentences, what you did and saw. problem: for "${CHECK_RESULT.broke}", the number report_problem gave, of a problem reported since start_breaking. One problem can serve several attempts.`,
      input: reportCheckInput,
      call: ({ screen, check, ...attempt }) => {
        listed(brief.screens, screen, 'screen');
        const { result, problem } = attempt;
        checkAttemptReport({ findings, screen, check, result, problem, isBroken: isBroken() });
        findings.checks.set(`${screen}:${check}`, attempt);
        return saved();
      },
    }),
  ];
}
