// Stops an agent running a git command that would switch, merge into, reset or rebase the main checkout,
// or that would write git config.
// Claude Code runs it before each shell command (.claude/settings.json), so you don't run it yourself.
// It reads the command as JSON on stdin. Exit code 2 blocks the command and says why.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const subcommandsThatMoveTheCheckout = new Set(['checkout', 'switch', 'merge', 'rebase', 'reset', 'pull']);
const gitOptionsWithValue = new Set(['-c', '--namespace', '--exec-path', '--config-env']);
const gitRepositoryOptions = { '--git-dir': 'GIT_DIR', '--work-tree': 'GIT_WORK_TREE' };
const controlOperators = new Set(['&&', '||', ';', '|', '&', '\n', '(', ')', '{', '}']);
const commandPrefixes = new Set(['command', 'exec', 'nohup', 'time', 'sudo', 'env', 'export']);
const shells = new Set(['bash', 'sh', 'zsh']);
const configReadOptions = new Set([
  '--get',
  '--get-all',
  '--get-regexp',
  '--get-urlmatch',
  '--get-color',
  '--get-colorbool',
  '--list',
  '-l',
]);
const configReadSubcommands = new Set(['get', 'list']);
const configWriteSubcommands = new Set(['set', 'unset', 'edit', 'rename-section', 'remove-section']);
const configWriteOptions = new Set([
  '--add',
  '--replace-all',
  '--unset',
  '--unset-all',
  '--rename-section',
  '--remove-section',
  '--edit',
  '-e',
]);
const configOptionsWithValue = new Set(['--file', '-f', '--blob', '--type', '--default', '--comment']);
const unresolvable = Symbol('unresolvable');

function readInsideQuotes({ command, index, quote }) {
  const char = command[index];
  if (char === quote) {
    return { text: '', nextIndex: index, openQuote: null };
  }
  if (char === '\\' && quote === '"' && index + 1 < command.length) {
    return { text: command[index + 1], nextIndex: index + 1, openQuote: quote };
  }
  return { text: char, nextIndex: index, openQuote: quote };
}

function tokenize(command) {
  const tokens = [];
  let word = null;
  let quote = null;
  const pushWord = () => {
    if (word !== null) {
      tokens.push(word);
    }
    word = null;
  };
  for (let index = 0; index < command.length; index += 1) {
    if (quote) {
      const { text, nextIndex, openQuote } = readInsideQuotes({ command, index, quote });
      word += text;
      index = nextIndex;
      quote = openQuote;
      continue;
    }
    const char = command[index];
    if (char === "'" || char === '"') {
      quote = char;
      word ??= '';
      continue;
    }
    if (char === '\\' && index + 1 < command.length) {
      const next = command[(index += 1)];
      if (next !== '\n') {
        word = (word ?? '') + next;
      }
      continue;
    }
    const pair = command.slice(index, index + 2);
    if (pair === '&&' || pair === '||') {
      pushWord();
      tokens.push({ operator: pair });
      index += 1;
      continue;
    }
    if (controlOperators.has(char)) {
      pushWord();
      tokens.push({ operator: char });
      continue;
    }
    if (/\s/.test(char)) {
      pushWord();
      continue;
    }
    word = (word ?? '') + char;
  }
  pushWord();
  return tokens;
}

function splitIntoSimpleCommands(tokens) {
  const commands = [{ words: [], after: null }];
  for (const token of tokens) {
    if (typeof token === 'string') {
      commands.at(-1).words.push(token);
    } else {
      commands.push({ words: [], after: token.operator });
    }
  }
  return commands;
}

function expand(word, variables) {
  let isUnresolved = false;
  const expanded = word
    .replace(/^~(?=\/|$)/, () => homedir())
    .replaceAll(/\$\{(\w+)\}|\$(\w+)/g, (_match, braced, bare) => {
      const name = braced ?? bare;
      const value = variables.get(name) ?? process.env[name];
      if (value === undefined) {
        isUnresolved = true;
      }
      return value ?? '';
    });
  if (isUnresolved || /\$\(|`/.test(word)) {
    return unresolvable;
  }
  return expanded;
}

function resolvePath(base, target, variables) {
  if (base === unresolvable) {
    return unresolvable;
  }
  const expanded = expand(target, variables);
  if (expanded === unresolvable) {
    return unresolvable;
  }
  return path.resolve(base, expanded);
}

function git(directory, repositoryEnv, ...gitArguments) {
  return execFileSync('git', ['-C', directory, ...gitArguments], {
    encoding: 'utf8',
    env: { ...process.env, ...repositoryEnv },
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function isMainCheckout(directory, repositoryEnv) {
  try {
    const gitPath = (flag) => git(directory, repositoryEnv, 'rev-parse', '--path-format=absolute', flag);
    return gitPath('--git-dir') === gitPath('--git-common-dir');
  } catch {
    return false;
  }
}

function currentBranch(directory, repositoryEnv) {
  try {
    return git(directory, repositoryEnv, 'symbolic-ref', '--short', 'HEAD');
  } catch {
    return null;
  }
}

function isAllowedInMainCheckout({ subcommand, args, runsIn, repositoryEnv }) {
  if ((subcommand === 'merge' || subcommand === 'rebase') && args.includes('--abort')) {
    return true;
  }
  if (
    subcommand !== 'pull' ||
    !args.includes('--ff-only') ||
    args.some((argument) => argument === '-r' || argument.startsWith('--rebase'))
  ) {
    return false;
  }
  const references = args.filter((argument) => !argument.startsWith('-'));
  const onlyPullsMain = references.every((ref, position) => ref === ['origin', 'main'][position]);
  return onlyPullsMain && currentBranch(runsIn, repositoryEnv) === 'main';
}

function isConfigRead(configArguments) {
  if (configArguments.some((argument) => configWriteOptions.has(argument))) {
    return false;
  }
  if (configArguments.some((argument) => configReadOptions.has(argument))) {
    return true;
  }
  const operands = [];
  for (let index = 0; index < configArguments.length; index += 1) {
    const [option, inlineValue] = configArguments[index].split(/=(.*)/s, 2);
    if (inlineValue === undefined && configOptionsWithValue.has(option)) {
      index += 1;
      continue;
    }
    if (!configArguments[index].startsWith('-')) {
      operands.push(configArguments[index]);
    }
  }
  if (configReadSubcommands.has(operands[0])) {
    return true;
  }
  return operands.length === 1 && !configWriteSubcommands.has(operands[0]);
}

function parseGitInvocation(words, directory, variables, assignments) {
  let runsIn = directory;
  const repositoryEnv = {};
  for (const name of Object.values(gitRepositoryOptions)) {
    if (assignments.has(name)) {
      repositoryEnv[name] = resolvePath(directory, assignments.get(name), variables);
    }
  }
  let index = 1;
  while (index < words.length && words[index].startsWith('-')) {
    const [option, inlineValue] = words[index].split(/=(.*)/s, 2);
    const value = inlineValue ?? words[index + 1] ?? '.';
    if (option === '-C') {
      runsIn = resolvePath(runsIn, value, variables);
      index += 2;
      continue;
    }
    const step = inlineValue === undefined ? 2 : 1;
    if (Object.hasOwn(gitRepositoryOptions, option)) {
      repositoryEnv[gitRepositoryOptions[option]] = resolvePath(runsIn, value, variables);
      index += step;
      continue;
    }
    index += gitOptionsWithValue.has(option) ? step : 1;
  }
  return { runsIn, repositoryEnv, subcommand: words[index], args: words.slice(index + 1) };
}

function takeAssignmentsAndPrefixes(words, variables) {
  const assignments = new Map();
  let index = 0;
  while (index < words.length) {
    const assignment = /^(\w+)=(.*)$/s.exec(words[index]);
    if (assignment) {
      assignments.set(assignment[1], assignment[2]);
      index += 1;
      continue;
    }
    if (commandPrefixes.has(words[index])) {
      index += 1;
      continue;
    }
    if (words[index] === 'timeout') {
      index += 2;
      continue;
    }
    break;
  }
  const command = words.slice(index);
  if (command.length === 0) {
    for (const [name, value] of assignments) {
      variables.set(name, value);
    }
  }
  return { command, assignments };
}

function findBlockedGitCommand(shellCommand, startDirectory) {
  const variables = new Map();
  let directory = startDirectory;
  let shouldStopOnError = false;
  const directoriesOutsideSubshells = [];
  const simpleCommands = splitIntoSimpleCommands(tokenize(shellCommand));
  for (const { words: rawWords, after } of simpleCommands) {
    if (after === '(') {
      directoriesOutsideSubshells.push(directory);
    }
    if (after === ')') {
      directory = directoriesOutsideSubshells.pop() ?? directory;
    }
    const { command: words, assignments } = takeAssignmentsAndPrefixes(rawWords, variables);
    const program = path.basename(words[0] ?? '');
    if (program === 'set' && words.some((word) => /^-\w*e/.test(word))) {
      shouldStopOnError = true;
    }
    if (program === 'cd' || program === 'pushd') {
      const target = words.find((word, position) => position > 0 && !word.startsWith('-')) ?? homedir();
      const next = resolvePath(directory, target, variables);
      if (next === unresolvable || after === '&&' || shouldStopOnError || existsSync(next)) {
        directory = next;
      }
      continue;
    }
    if (shells.has(program) && words.includes('-c')) {
      const blocked = findBlockedGitCommand(words[words.indexOf('-c') + 1] ?? '', directory);
      if (blocked) {
        return blocked;
      }
      continue;
    }
    if (program !== 'git') {
      continue;
    }
    const invocation = parseGitInvocation(words, directory, variables, assignments);
    if (invocation.subcommand === 'config' && !isConfigRead(invocation.args)) {
      return {
        words,
        reason: 'it writes git config, which the user owns and every worktree of a clone shares',
        kind: 'config',
      };
    }
    if (!subcommandsThatMoveTheCheckout.has(invocation.subcommand)) {
      continue;
    }
    const paths = [invocation.runsIn, ...Object.values(invocation.repositoryEnv)];
    if (paths.includes(unresolvable)) {
      return {
        words,
        reason: 'its directory depends on a variable or command substitution this hook cannot resolve',
        kind: 'checkout',
      };
    }
    if (isMainCheckout(invocation.runsIn, invocation.repositoryEnv) && !isAllowedInMainCheckout(invocation)) {
      return { words, reason: `it would run in the main checkout at ${invocation.runsIn}`, kind: 'checkout' };
    }
  }
  return null;
}

let stdin = '';
for await (const chunk of process.stdin) {
  stdin += chunk;
}
const input = JSON.parse(stdin);
const blocked = findBlockedGitCommand(input.tool_input?.command ?? '', input.cwd ?? process.cwd());

const advice = {
  checkout: [
    'Agents never switch, merge into, reset or rebase the main checkout, because the user may be working in it.',
    'Run it in a worktree instead (`git worktree add <scratchpad>/<slug>-wt ...`), using a literal path in `cd` or `git -C`.',
    'The exceptions are `git merge --abort`, `git rebase --abort`, and `git pull --ff-only` while `main` is checked out.',
  ],
  config: [
    'Agents leave git config as the user set it. Reading it (`git config --get <key>`, `git config --list`) is fine.',
    'For one command, pass a setting with `git -c <key>=<value> <command>`.',
  ],
};

if (blocked) {
  process.stderr.write(
    [`Blocked \`${blocked.words.join(' ')}\`: ${blocked.reason}.`, ...advice[blocked.kind]].join('\n') + '\n',
  );
  process.exit(2);
}
