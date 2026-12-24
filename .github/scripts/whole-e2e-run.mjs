import { readdirSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const e2eDirectory = path.join(import.meta.dirname, '../../apps/web/e2e');
const e2eScript = /^e2e(:isolated|:dev-servers)?$/;
const otherRun = /^(vitest|test|test:.+|screens|screenshots)$/;
const narrowingOption =
  /^(-g.*|--grep(=.*)?|--test-list(=.*)?|--only-changed(=.*)?|--list|--help)$|(screens|screenshots)\.config\.ts$/;
const optionsWithoutValue = new Set([
  '--',
  '--fail-on-flaky-tests',
  '--forbid-only',
  '--fully-parallel',
  '--headed',
  '--ignore-snapshots',
  '--last-failed',
  '--no-deps',
  '--pass-with-no-tests',
  '--quiet',
  '--ui',
  '-x',
]);

function journeyArguments(command) {
  for (const [index, word] of command.entries()) {
    if (path.basename(word) === 'playwright' && command[index + 1] === 'test') {
      return command.slice(index + 2);
    }
    if (otherRun.test(word)) {
      return;
    }
    if (e2eScript.test(word)) {
      return command.slice(index + 1);
    }
  }
}

const attachedShortValue = /^-[a-zA-Z]./;

function takesNextArgument(argument) {
  return (
    argument?.startsWith('-') &&
    !argument.includes('=') &&
    !attachedShortValue.test(argument) &&
    !optionsWithoutValue.has(argument)
  );
}

function fileFilters(argumentList) {
  return argumentList.filter(
    (argument, index) => !argument.startsWith('-') && !takesNextArgument(argumentList[index - 1]),
  );
}

function asPlaywrightPattern(filter) {
  const file = filter.replace(/:\d+(:\d+)?$/, '');
  const [, source, flags] = /^\/(.*)\/([gi]*)$/.exec(file) ?? [undefined, file, 'gi'];
  return new RegExp(source, flags.replace('g', ''));
}

function runsWholeSuite(command) {
  const argumentList = journeyArguments(command);
  if (!argumentList || argumentList.some((argument) => narrowingOption.test(argument))) {
    return false;
  }
  const patterns = fileFilters(argumentList).map(asPlaywrightPattern);
  return readdirSync(e2eDirectory, { recursive: true })
    .filter((file) => file.endsWith('.e2e.ts'))
    .every((file) => patterns.length === 0 || patterns.some((pattern) => pattern.test(path.join(e2eDirectory, file))));
}

process.exitCode = runsWholeSuite(process.argv.slice(2)) ? 0 : 1;
