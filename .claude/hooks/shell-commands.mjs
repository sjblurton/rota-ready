const controlOperators = new Set(['&&', '||', ';', '|', '&', '\n', '(', ')', '{', '}']);
const commandPrefixes = new Set(['command', 'exec', 'nohup', 'time', 'sudo', 'env', 'export']);
export const shells = new Set(['bash', 'sh', 'zsh']);

function tokenize(command) {
  const tokens = [];
  let word = null;
  let quote = null;
  const pushWord = () => {
    if (word !== null) tokens.push(word);
    word = null;
  };
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (quote) {
      if (char === quote) quote = null;
      else if (char === '\\' && quote === '"' && index + 1 < command.length) word += command[(index += 1)];
      else word += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      word ??= '';
      continue;
    }
    if (char === '\\' && index + 1 < command.length) {
      const next = command[(index += 1)];
      if (next !== '\n') word = (word ?? '') + next;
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

export function splitIntoSimpleCommands(shellCommand) {
  const commands = [{ words: [], after: null }];
  for (const token of tokenize(shellCommand)) {
    if (typeof token === 'string') commands.at(-1).words.push(token);
    else commands.push({ words: [], after: token.operator });
  }
  return commands;
}

export function takeAssignmentsAndPrefixes(words, variables) {
  const assignments = new Map();
  let index = 0;
  while (index < words.length) {
    const assignment = /^(\w+)=(.*)$/s.exec(words[index]);
    if (assignment) {
      assignments.set(assignment[1], assignment[2]);
      index += 1;
    } else if (commandPrefixes.has(words[index])) {
      index += 1;
    } else if (words[index] === 'timeout') {
      index += 2;
    } else {
      break;
    }
  }
  const command = words.slice(index);
  if (command.length === 0) for (const [name, value] of assignments) variables.set(name, value);
  return { command, assignments };
}
