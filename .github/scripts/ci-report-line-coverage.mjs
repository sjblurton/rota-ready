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

function span({ start, end }, isRun) {
  return { start, end, isRun };
}

function locationsOf(coverage) {
  return [
    ...Object.entries(coverage.statementMap).map(([id, location]) => span(location, coverage.s[id] > 0)),
    ...Object.entries(coverage.fnMap).map(([id, { loc }]) => span(loc, coverage.f[id] > 0)),
    ...Object.entries(coverage.branchMap).flatMap(([id, { locations }]) =>
      locations.map((location, index) => span(location, coverage.b[id][index] > 0)),
    ),
  ];
}

function sizeOf({ start, end }) {
  return (end.line - start.line) * 100_000 + (end.column - start.column);
}

function innermostAround({ locations, line }) {
  const around = locations.filter(({ start, end }) => start.line <= line && line <= end.line);
  const smallest = Math.min(...around.map(sizeOf));
  const innermost = around.filter((location) => sizeOf(location) === smallest);
  return innermost.length === 0 ? undefined : innermost.every(({ isRun }) => isRun);
}

function withUnmappedLinesFilled({ journey, wanted }) {
  const filled = new Map(journey.lines);
  for (const line of wanted) {
    const isRun = filled.has(line) ? undefined : innermostAround({ locations: journey.locations, line });
    if (isRun !== undefined) {
      filled.set(line, isRun);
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
      locations: locationsOf(coverage),
      branches: branchesOf(coverage),
    }));
  } catch {
    return [];
  }
}

function addTo({ files, found }) {
  const earlier = files.get(found.file);
  const lines = new Map(earlier?.lines);
  for (const [line, isRun] of found.lines) {
    lines.set(line, lines.get(line) === true || isRun);
  }
  files.set(found.file, {
    lines,
    branches: isWeb(found.file) ? [] : [...(earlier?.branches ?? []), ...found.branches],
  });
}

function mergeEntriesOfOneFile(entries) {
  const lines = new Map();
  for (const entry of entries) {
    for (const [line, isRun] of entry.lines) {
      lines.set(line, lines.get(line) === true || isRun);
    }
  }
  return {
    file: entries[0].file,
    lines,
    locations: entries.flatMap(({ locations }) => locations),
    branches: entries.flatMap(({ branches }) => branches),
  };
}

function journeyFiles(entries) {
  const byFile = Map.groupBy(entries, ({ file }) => file);
  return [...byFile.values()].map((group) => mergeEntriesOfOneFile(group));
}

export function readLineCoverage({ repositoryRoot, packageDirectories }) {
  const files = new Map();
  for (const directory of packageDirectories) {
    const file = path.resolve(repositoryRoot, directory, 'coverage/coverage-final.json');
    const foundFiles = readFinal({ repositoryRoot, file });
    for (const found of foundFiles) {
      addTo({ files, found });
    }
  }
  const journeyFile = path.resolve(repositoryRoot, journeyCoverageDirectory, 'coverage-final.json');
  const journeys = journeyFiles(readFinal({ repositoryRoot, file: journeyFile }));
  for (const journey of journeys) {
    const wanted = [...(files.get(journey.file)?.lines.keys() ?? [])];
    const filled = isWeb(journey.file) ? withUnmappedLinesFilled({ journey, wanted }) : journey.lines;
    addTo({ files, found: { ...journey, lines: filled } });
  }
  return files;
}
