import { createServer, type ServerResponse } from 'node:http';
import type { UNTIL_CLOSE_END } from '@rota-ready/shared';

export const STUB_DRAFT_SHIFT = { days: 3, startTime: '09:00', endTime: '17:00' };

export const STUB_PROPOSE_FIRST_SHIFT_TWICE = 'stub-propose-first-shift-twice';

export const STUB_FAIL_ONCE_AFTER_ONE_SHIFT = 'Stub: fail once after one Shift';

export const STUB_SKIP_THEN_FAIL_ONCE = 'Stub: skip a Shift, then fail once';

export const STUB_HOLD_AFTER_ONE_SHIFT = 'Stub: hold after one Shift';

export const STUB_HOLD_UNTIL_RELEASED = 'Stub: hold until released';

export const STUB_REPLY_WITH_MARKUP = 'Stub: reply with markup';

export const STUB_REPLY = 'Drafted the Week.';

export const STUB_MARKUP_REPLY = 'Sam could not take <b>Friday</b>.\n<img src=x onerror=alert(1)>';

export const STUB_FILL_THE_WEEK = 'Friday will be about a third busier';

const FILL_THE_WEEK_REPLY =
  'Saturday still needs a second Kitchen Porter: that Shift would take Dan over their Maximum Hours.';

const UNTIL_CLOSE: typeof UNTIL_CLOSE_END = 'close';
const TUESDAY = 1;
const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;
const SATURDAY = 5;
const SUNDAY = 6;

type ScriptedShift = [day: number, name: string, start: string, end: string, role: string];

const FILLED_WEEK: ScriptedShift[] = [
  [TUESDAY, 'Priya Shah', '11:00', '19:00', 'Head Chef'],
  [TUESDAY, 'Tom Okafor', '11:00', '19:00', 'Chef'],
  [TUESDAY, 'Ellie Ward', '14:00', UNTIL_CLOSE, 'Chef'],
  [TUESDAY, 'Marek Nowak', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [WEDNESDAY, 'Priya Shah', '11:00', '19:00', 'Head Chef'],
  [WEDNESDAY, 'Tom Okafor', '14:00', UNTIL_CLOSE, 'Chef'],
  [WEDNESDAY, 'Marek Nowak', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [THURSDAY, 'Priya Shah', '11:00', '19:00', 'Head Chef'],
  [THURSDAY, 'Tom Okafor', '14:00', UNTIL_CLOSE, 'Chef'],
  [THURSDAY, 'Dan Price', '11:00', '16:00', 'Kitchen Porter'],
  [THURSDAY, 'Marek Nowak', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [FRIDAY, 'Priya Shah', '11:00', '19:00', 'Head Chef'],
  [FRIDAY, 'Tom Okafor', '14:00', UNTIL_CLOSE, 'Chef'],
  [FRIDAY, 'Ellie Ward', '17:00', UNTIL_CLOSE, 'Chef'],
  [FRIDAY, 'Marek Nowak', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [FRIDAY, 'Dan Price', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [SATURDAY, 'Priya Shah', '11:00', '19:00', 'Head Chef'],
  [SATURDAY, 'Tom Okafor', '14:00', UNTIL_CLOSE, 'Chef'],
  [SATURDAY, 'Marek Nowak', '17:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [SATURDAY, 'Dan Price', '11:00', UNTIL_CLOSE, 'Kitchen Porter'],
  [SUNDAY, 'Ellie Ward', '11:00', '19:00', 'Chef'],
  [SUNDAY, 'Tom Okafor', '14:00', UNTIL_CLOSE, 'Chef'],
];

export async function releaseHeldStub(token: string) {
  const port = process.env.E2E_ANTHROPIC_STUB_PORT ?? 3001;
  await fetch(`http://localhost:${port}/release/${token}`, { method: 'POST' });
}

const CHUNK_DELAY_MS = 700;
const port = Number(process.env.ANTHROPIC_STUB_PORT ?? 3001);
const promptsAlreadyFailed = new Set<string>();
const releases = new Map<string, { promise: Promise<void>; release: () => void }>();

function releaseFor(token: string) {
  const known = releases.get(token);
  if (known) {
    return known;
  }
  const { promise, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
  const created = { promise, release };
  releases.set(token, created);
  return created;
}

function tokenToHoldFor(prompt: string) {
  const [, token] = new RegExp(`${STUB_HOLD_UNTIL_RELEASED} (\\S+)`).exec(prompt) ?? [];
  return token;
}

interface StubRequest {
  model?: string;
  tools?: { name: string }[];
  messages: { role: string; content: string | { type: string }[] }[];
}

function send(res: ServerResponse, event: string, data: object) {
  res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`);
}

function pause() {
  return new Promise((resolve) => setTimeout(resolve, CHUNK_DELAY_MS));
}

function startMessage(res: ServerResponse, model: string) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  send(res, 'message_start', {
    message: {
      id: 'msg_stub',
      type: 'message',
      role: 'assistant',
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 800, cache_creation_input_tokens: 400 },
    },
  });
}

function endMessage(res: ServerResponse, stopReason: string, outputTokens: number) {
  send(res, 'message_delta', {
    delta: { stop_reason: stopReason, stop_sequence: null },
    usage: { output_tokens: outputTokens },
  });
  send(res, 'message_stop', {});
  res.end();
}

async function streamText(res: ServerResponse, model: string, chunks: string[]) {
  startMessage(res, model);
  send(res, 'content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (const text of chunks) {
    await pause();
    if (res.destroyed) {
      return;
    }
    send(res, 'content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
  }
  send(res, 'content_block_stop', { index: 0 });
  endMessage(res, 'end_turn', chunks.length);
}

function shiftsToPropose(prompt: string) {
  const [, staffKey, role] = /^- (s\d+): [^;]+; can work: ([^,;\n]+)/m.exec(prompt) ?? [];
  if (!staffKey || !role) {
    return [];
  }
  const days = [...prompt.matchAll(/^- \w+ \d+ \w+ \((\d{4}-\d{2}-\d{2})\): open/gm)].map(([, date]) => date);
  const proposals = days.slice(0, STUB_DRAFT_SHIFT.days).map((date) => ({
    staff_member: staffKey,
    date,
    start: STUB_DRAFT_SHIFT.startTime,
    end: STUB_DRAFT_SHIFT.endTime,
    role,
  }));
  const [first] = proposals;
  return first && prompt.includes(STUB_PROPOSE_FIRST_SHIFT_TWICE) ? [...proposals, first] : proposals;
}

function fillsTheWeek(prompt: string) {
  return prompt.includes(STUB_FILL_THE_WEEK);
}

function filledWeek(prompt: string) {
  const [week = ''] = /<week>[\s\S]*?<\/week>/.exec(prompt) ?? [];
  const dates = [...week.matchAll(/\((\d{4}-\d{2}-\d{2})\)/g)].map(([, date]) => date);
  const keys = new Map([...prompt.matchAll(/^- (s\d+): ([^;]+);/gm)].map(([, key, name]) => [name, key]));
  return FILLED_WEEK.map(([day, name, start, end, role]) => ({
    staff_member: keys.get(name),
    date: dates[day],
    start,
    end,
    role,
  }));
}

function instructionsOf(prompt: string) {
  const [instructions = ''] = /<instructions>[\s\S]*<\/instructions>/.exec(prompt) ?? [];
  return instructions;
}

type FailsThisTimeArguments = { prompt: string; marker: string };

function failsThisTime({ prompt, marker }: FailsThisTimeArguments) {
  const instructions = instructionsOf(prompt);
  if (!instructions.includes(marker) || promptsAlreadyFailed.has(instructions)) {
    return false;
  }
  promptsAlreadyFailed.add(instructions);
  return true;
}

function proposalsToSkipThenFill(prompt: string, proposals: ReturnType<typeof shiftsToPropose>) {
  const [first, ...rest] = proposals;
  const shouldFailAtEnd = failsThisTime({ prompt, marker: STUB_SKIP_THEN_FAIL_ONCE });
  return { proposals: shouldFailAtEnd && first ? [first, first] : rest, shouldFailAtEnd };
}

function holdsAfterOneShift(prompt: string) {
  return instructionsOf(prompt).includes(STUB_HOLD_AFTER_ONE_SHIFT);
}

function scriptOf(prompt: string) {
  if (instructionsOf(prompt).includes(STUB_SKIP_THEN_FAIL_ONCE)) {
    return proposalsToSkipThenFill(prompt, shiftsToPropose(prompt));
  }
  const proposals = fillsTheWeek(prompt) ? filledWeek(prompt) : shiftsToPropose(prompt);
  return { proposals, shouldFailAtEnd: false };
}

function failMidStream(res: ServerResponse) {
  res.write(
    `event: error\ndata: ${JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })}\n\n`,
  );
  res.end();
}

type StreamShiftProposalsArguments = {
  res: ServerResponse;
  model: string;
  toolName: string;
  prompt: string;
};

async function streamShiftProposals({ res, model, toolName, prompt }: StreamShiftProposalsArguments) {
  const { proposals, shouldFailAtEnd } = scriptOf(prompt);
  const shouldFailAfterOne = failsThisTime({ prompt, marker: STUB_FAIL_ONCE_AFTER_ONE_SHIFT });
  const shouldHoldAfterOne = holdsAfterOneShift(prompt);
  const holdToken = tokenToHoldFor(prompt);
  startMessage(res, model);
  for (const [index, input] of proposals.entries()) {
    if (shouldFailAfterOne && index === 1) {
      failMidStream(res);
      return;
    }
    if (shouldHoldAfterOne && index === 1) {
      await new Promise((resolve) => res.once('close', resolve));
      return;
    }
    if (holdToken && index === 1) {
      await Promise.race([releaseFor(holdToken).promise, new Promise((resolve) => res.once('close', resolve))]);
    }
    await pause();
    if (res.destroyed) {
      return;
    }
    send(res, 'content_block_start', {
      index,
      content_block: { type: 'tool_use', id: `toolu_stub_${index}`, name: toolName, input: {} },
    });
    send(res, 'content_block_delta', {
      index,
      delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) },
    });
    send(res, 'content_block_stop', { index });
  }
  if (shouldFailAtEnd) {
    failMidStream(res);
    return;
  }
  endMessage(res, 'tool_use', proposals.length);
}

function isReplyToToolCalls({ messages }: StubRequest) {
  const last = messages.at(-1)?.content;
  return Array.isArray(last) && last.some(({ type }) => type === 'tool_result');
}

function replyTo(prompt: string) {
  if (fillsTheWeek(prompt)) {
    return FILL_THE_WEEK_REPLY;
  }
  return prompt.includes(STUB_REPLY_WITH_MARKUP) ? STUB_MARKUP_REPLY : STUB_REPLY;
}

function respond(res: ServerResponse, body: StubRequest) {
  const model = body.model ?? 'claude-haiku-5-5';
  const tool = body.tools?.[0];
  if (!tool) {
    res.writeHead(400).end();
    return;
  }
  const first = body.messages[0]?.content;
  const prompt = typeof first === 'string' ? first : '';
  if (isReplyToToolCalls(body)) {
    return streamText(res, model, [replyTo(prompt)]);
  }
  return streamShiftProposals({ res, model, toolName: tool.name, prompt });
}

if (import.meta.main) {
  createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      return res.end('ok');
    }
    const [, releaseToken] = /^\/release\/(\S+)$/.exec(req.url ?? '') ?? [];
    if (releaseToken && req.method === 'POST') {
      releaseFor(releaseToken).release();
      return res.end('released');
    }
    if (req.method !== 'POST' || !req.url?.startsWith('/v1/messages')) {
      res.writeHead(404).end();
      return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on('end', () => void respond(res, JSON.parse(Buffer.concat(chunks).toString()) as StubRequest));
  }).listen(port);
}
