import { createHash } from 'node:crypto';
import { isCiScript, isMeasuredFile } from './ci-report-changed-lines.mjs';
import { shortNames } from './ci-report-file-names.mjs';

export const FILES_SHOWN = 10;

export function lineLink({ repositoryUrl, pullNumber, path, firstLine }) {
  const hash = createHash('sha256').update(path).digest('hex');
  return `${repositoryUrl}/pull/${pullNumber}/files#diff-${hash}R${firstLine}`;
}

function ranges(lines) {
  const grouped = [];
  const sorted = lines.toSorted((first, second) => first - second);
  for (const line of sorted) {
    const last = grouped.at(-1);
    if (last && last.end + 1 === line) {
      last.end = line;
      continue;
    }
    grouped.push({ start: line, end: line });
  }
  return grouped;
}

export function untestedLineCells({ lines, linkTo }) {
  return ranges(lines)
    .map(({ start, end }) => {
      const label = start === end ? String(start) : `${start}–${end}`;
      const link = linkTo(start);
      return link ? `[${label}](${link})` : label;
    })
    .join(', ');
}

export function diffCoverage({ changed, coverage }) {
  const result = { tested: 0, total: 0, branchesNotRun: 0, untested: [], ciScriptCount: 0 };
  for (const [path, lines] of changed) {
    if (isCiScript(path)) {
      result.ciScriptCount += 1;
    }
    const measured = isMeasuredFile(path) && coverage.get(path);
    if (!measured) {
      continue;
    }
    const counted = lines.filter((line) => measured.lines.has(line));
    const notRun = counted.filter((line) => !measured.lines.get(line));
    result.total += counted.length;
    result.tested += counted.length - notRun.length;
    result.branchesNotRun += measured.branches.filter(({ line, isRun }) => !isRun && lines.includes(line)).length;
    if (notRun.length > 0) {
      result.untested.push({ path, lines: notRun });
    }
  }
  result.untested.sort(
    (first, second) => second.lines.length - first.lines.length || first.path.localeCompare(second.path),
  );
  return result;
}

function percent({ tested, total }) {
  return `${Math.round((tested / total) * 100)}%`;
}

function plural({ count, one, many }) {
  return `${count} ${count === 1 ? one : many}`;
}

function figure(result) {
  const branches =
    result.branchesNotRun > 0
      ? `, ${plural({ count: result.branchesNotRun, one: 'branch', many: 'branches' })} on changed lines not run`
      : '';
  return `Changed code tested: ${result.tested} of ${result.total} lines (${percent(result)})${branches}`;
}

function table({ files, names, linkTo }) {
  return [
    '| File | Lines not run |',
    '|---|---|',
    ...files.map(
      ({ path, lines }) =>
        `| \`${names.get(path)}\` | ${untestedLineCells({ lines, linkTo: (line) => linkTo({ path, line }) })} |`,
    ),
  ];
}

function untestedLines({ result, linkTo }) {
  const names = shortNames(result.untested.map(({ path }) => path));
  const shown = result.untested.slice(0, FILES_SHOWN);
  const folded = result.untested.slice(FILES_SHOWN);
  return [
    figure(result),
    '',
    ...table({ files: shown, names, linkTo }),
    ...(folded.length === 0
      ? []
      : [
          '',
          `<details><summary>${plural({ count: folded.length, one: 'more file', many: 'more files' })}</summary>`,
          '',
          ...table({ files: folded, names, linkTo }),
          '',
          '</details>',
        ]),
  ];
}

function measuredLines({ result, linkTo }) {
  if (result.total === 0) {
    return ['No changed lines to measure.'];
  }
  if (result.untested.length === 0 && result.branchesNotRun === 0) {
    return [`All ${result.total} changed lines ran in tests.`];
  }
  if (result.untested.length === 0) {
    return [figure(result)];
  }
  return untestedLines({ result, linkTo });
}

export function diffCoverageLines({ changes, coverage, repositoryUrl, pullNumber, hasWholeJourney }) {
  if (!changes) {
    return ["Changed code tested: the PR's diff couldn't be read on this run."];
  }
  const result = diffCoverage({ changed: changes.changed, coverage });
  const linkTo = ({ path, line }) => {
    const firstLine = changes.headlineOf({ path, line });
    return firstLine && lineLink({ repositoryUrl, pullNumber, path, firstLine });
  };
  return [
    ...measuredLines({ result, linkTo }),
    ...(hasWholeJourney
      ? []
      : ['', "The journey's coverage is missing or incomplete, so web lines only the journey runs show as not run."]),
    ...(result.ciScriptCount === 0
      ? []
      : [
          '',
          `Changed but not measured: ${plural({ count: result.ciScriptCount, one: 'CI script file', many: 'CI script files' })}.`,
        ]),
  ];
}
