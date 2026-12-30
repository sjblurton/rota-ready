import type { Brief } from './brief.ts';
import { text, tool, type Tool } from './mcp-server.ts';
import { checkCriterionReport, checkProblem, checkScreenReport, checkTicketRead } from './report-rules.ts';
import { RESULT, VERDICT, WHY, type Findings } from './report.ts';
import { noInput, reportCriterionInput, reportProblemInput, reportScreenInput } from './tool-inputs.ts';
import type { ToolName } from './tool-names.ts';
import { listed } from './listed.ts';

type ReportToolsArguments = { brief: Brief; findings: Findings; onSaved: () => void };

export function reportTools({ brief, findings, onSaved }: ReportToolsArguments): Tool<ToolName>[] {
  function saved() {
    onSaved();
    return Promise.resolve([text('Saved.')]);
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
      description: `Report one problem, one call each. sentence: one plain sentence. why: "${WHY.lostData}" when something typed or saved was lost, "${WHY.broken}" when something did not work or you thought it was broken, "${WHY.shownTooMuch}" when it shows somebody what they should not see, "${WHY.neededHelp}" when you could not go on without Help or what was asked for, "${WHY.missedTicket}" when a point of the ticket is missing (give its number in criterion), and "${WHY.easeOfUse}" for everything else. picture: the number keep_picture gave for a picture of this screen and size that shows it. steps: how somebody signed in to a freshly set up app sees it for themselves.`,
      input: reportProblemInput,
      call: ({ picture, screen, why, ...problem }) => {
        const kept = listed(findings.kept, picture, 'kept picture');
        if (kept.screen !== screen || kept.size !== problem.size) {
          throw new Error(`Not saved: picture ${picture} is of screen ${kept.screen} on a ${kept.size}.`);
        }
        checkProblem({ brief, findings, why, criterion: problem.criterion });
        findings.problems.push({ ...problem, screen, file: kept.file });
        const { criterion } = problem;
        const answer = criterion === undefined ? undefined : findings.criteria.get(criterion);
        if (criterion === undefined || answer === undefined || answer.result === RESULT.notMet) {
          return saved();
        }
        findings.criteria.delete(criterion);
        onSaved();
        return Promise.resolve([text(`Saved. Now report point ${criterion} again with report_criterion.`)]);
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
        if (answer.result !== RESULT.notMet) {
          findings.problems = findings.problems.filter((problem) => problem.criterion !== criterion);
        }
        findings.criteria.set(criterion, answer);
        return saved();
      },
    }),
  ];
}
