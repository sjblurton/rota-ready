import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { journeyCoverageDirectory } from './journey-coverage.mjs';

const isWeb = (file) => file.startsWith('apps/web/');

function repositoryPath({ file, repositoryRoot }) {
  const relative = path.isAbsolute(file) ? path.relative(repositoryRoot, file) : file;
  const withoutRouteSplit = relative.replace(/tsr-split=.*$/, '');
  return withoutRouteSplit.startsWith('src/') ? `apps/web/${withoutRouteSplit}` : withoutRouteSplit;
}

function linesOf(coverage) {
  const lines = new Map();
  for (const [id, { start }] of Object.entries(coverage.statementMap)) {
    lines.set(start.line, lines.get(start.line) === true || coverage.s[id] > 0);
  }
  return lines;
}

function statementsOf(coverage) {
  return Object.entries(coverage.statementMap).map(([id, { start, end }]) => ({
    start: start.line,
    end: end.line,
    isRun: coverage.s[id] > 0,
  }));
}

function innermostAround({ statements, line }) {
  const around = statements.filter(({ start, end }) => start <= line && line <= end);
  return around.toSorted((first, second) => first.end - first.start - (second.end - second.start))[0];
}

function withLinesInsideStatements({ lines, statements, wanted }) {
  const filled = new Map(lines);
  for (const line of wanted) {
    const around = filled.has(line) ? undefined : innermostAround({ statements, line });
    if (around) {
      filled.set(line, around.isRun);
    }
  }
  return filled;
}

function branchesOf(coverage) {
  return Object.entries(coverage.branchMap).flatMap(([id, { locations }]) =>
    coverage.b[id].map((count, index) => ({ line: (locations[index] ?? locations[0]).start.line, isRun: count > 0 })),
  );
}

function readFinal({ repositoryRoot, file }) {
  if (!existsSync(file)) {
    return [];
  }
  try {
    return Object.entries(JSON.parse(readFileSync(file, 'utf8'))).map(([name, coverage]) => ({
      file: repositoryPath({ file: name, repositoryRoot }),
      lines: linesOf(coverage),
      statements: statementsOf(coverage),
      branches: branchesOf(coverage),
    }));
  } catch {
    return [];
  }
}

function addTo({ files, found }) {
  const earlier = files.get(found.file);
  const lines = new Map(earlier?.lines);
  const foundLines = isWeb(found.file)
    ? withLinesInsideStatements({ lines: found.lines, statements: found.statements, wanted: lines.keys() })
    : found.lines;
  for (const [line, isRun] of foundLines) {
    lines.set(line, lines.get(line) === true || isRun);
  }
  files.set(found.file, {
    lines,
    branches: isWeb(found.file) ? [] : [...(earlier?.branches ?? []), ...found.branches],
  });
}

export function readLineCoverage({ repositoryRoot, packageDirectories }) {
  const files = new Map();
  const sources = [
    ...packageDirectories.map((directory) => path.resolve(repositoryRoot, directory, 'coverage/coverage-final.json')),
    path.resolve(repositoryRoot, journeyCoverageDirectory, 'coverage-final.json'),
  ];
  for (const file of sources) {
    const foundFiles = readFinal({ repositoryRoot, file });
    for (const found of foundFiles) {
      addTo({ files, found });
    }
  }
  return files;
}
