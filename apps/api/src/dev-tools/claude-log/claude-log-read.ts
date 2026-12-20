import { z } from 'zod';
import { loggedCallOf, type LoggedCall } from './claude-log-proxy.js';

const PROPOSE_SHIFT = 'propose_shift';

const contentBlockSchema = z.looseObject({
  type: z.string(),
  id: z.string().optional(),
  name: z.string().optional(),
  text: z.string().optional(),
  input: z.unknown().optional(),
  tool_use_id: z.string().optional(),
  content: z.unknown().optional(),
  is_error: z.boolean().optional(),
});

type ContentBlock = z.infer<typeof contentBlockSchema>;

const recordSchema = z.record(z.string(), z.unknown());

interface Message {
  role: string;
  content: string | ContentBlock[];
}

interface RequestBody {
  model?: string;
  tools?: { name: string }[];
  messages?: Message[];
}

interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

interface Answer {
  blocks: ContentBlock[];
  usage: Usage;
}

interface ProposedShift {
  staff_member?: string;
  date?: string;
  start?: string;
  end?: string;
  role?: string;
}

const NO_USAGE: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

function asRecord(value: unknown): Record<string, unknown> {
  const parsed = recordSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

function numberOf(value: unknown): number {
  return typeof value === 'number' ? value : 0;
}

function usageOf(raw: unknown): Usage {
  const usage = asRecord(raw);
  return {
    inputTokens: numberOf(usage.input_tokens),
    outputTokens: numberOf(usage.output_tokens),
    cacheReadTokens: numberOf(usage.cache_read_input_tokens),
    cacheWriteTokens: numberOf(usage.cache_creation_input_tokens),
  };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function eventsOf(response: string): Record<string, unknown>[] {
  return response.split('\n\n').flatMap((frame) => {
    const data = frame
      .split('\n')
      .filter((line) => line.startsWith('data: '))
      .map((line) => line.slice('data: '.length))
      .join('');
    return data ? [asRecord(parseJson(data))] : [];
  });
}

type StreamState = { blocks: ContentBlock[]; partialInputs: Map<number, string>; usage: Usage };

type StreamEvent = Record<string, unknown>;

function startMessage(event: StreamEvent, stream: StreamState) {
  stream.usage = usageOf(asRecord(event.message).usage);
}

function updateMessage(event: StreamEvent, stream: StreamState) {
  stream.usage = { ...stream.usage, outputTokens: numberOf(asRecord(event.usage).output_tokens) };
}

function startContentBlock(event: StreamEvent, stream: StreamState) {
  const started = contentBlockSchema.safeParse(event.content_block);
  if (started.success) {
    stream.blocks[numberOf(event.index)] = { ...started.data };
  }
}

function addToContentBlock(event: StreamEvent, stream: StreamState) {
  const index = numberOf(event.index);
  const delta = asRecord(event.delta);
  const block = stream.blocks[index];
  if (block && delta.type === 'text_delta') {
    block.text = `${block.text ?? ''}${String(delta.text)}`;
  }
  if (block && delta.type === 'input_json_delta') {
    stream.partialInputs.set(index, `${stream.partialInputs.get(index) ?? ''}${String(delta.partial_json)}`);
  }
}

const streamEventHandlers: Record<string, (event: StreamEvent, stream: StreamState) => void> = {
  message_start: startMessage,
  message_delta: updateMessage,
  content_block_start: startContentBlock,
  content_block_delta: addToContentBlock,
};

function answerFromStream(response: string): Answer {
  const stream: StreamState = { blocks: [], partialInputs: new Map(), usage: NO_USAGE };
  for (const event of eventsOf(response)) {
    const type = String(event.type);
    if (Object.hasOwn(streamEventHandlers, type)) {
      streamEventHandlers[type]?.(event, stream);
    }
  }
  const { blocks, partialInputs, usage } = stream;
  for (const [index, json] of partialInputs) {
    const block = blocks[index];
    if (block) {
      block.input = parseJson(json);
    }
  }
  return { blocks, usage };
}

function answerOf({ response }: LoggedCall): Answer {
  const whole = asRecord(parseJson(response));
  const wholeBlocks = z.array(contentBlockSchema).safeParse(whole.content);
  if (wholeBlocks.success) {
    return { blocks: wholeBlocks.data, usage: usageOf(whole.usage) };
  }
  return answerFromStream(response);
}

function bodyOf({ request }: LoggedCall): RequestBody {
  return asRecord(request);
}

function promptOf(call: LoggedCall): string | null {
  const first = bodyOf(call).messages?.[0];
  return typeof first?.content === 'string' ? first.content : null;
}

function isDraft(call: LoggedCall): boolean {
  return bodyOf(call).tools?.some(({ name }) => name === PROPOSE_SHIFT) ?? false;
}

type BlockOfArguments = { prompt: string; tag: string };

function blockOf({ prompt, tag }: BlockOfArguments): string {
  return new RegExp(String.raw`<${tag}>\n([\s\S]*?)\n</${tag}>`).exec(prompt)?.[1] ?? '';
}

type LineValueArguments = { text: string; label: string };

function lineValue({ text, label }: LineValueArguments): string {
  return new RegExp(`^${label}: (.*)$`, 'm').exec(text)?.[1] ?? '(unknown)';
}

function staffNamesIn(prompt: string): Map<string, string> {
  return new Map(
    [...blockOf({ prompt, tag: 'staff' }).matchAll(/^- (s\d+): ([^;]+);/gm)].flatMap(([, key, name]) =>
      key && name ? [[key, name] as const] : [],
    ),
  );
}

function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function resultText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map((part) => textOf(asRecord(part).text)).join('');
  }
  return '';
}

function proposalText(input: unknown, names: Map<string, string>): string {
  const shift = asRecord(input) as ProposedShift;
  const staffMember = shift.staff_member;
  const who = staffMember ? `${staffMember} (${names.get(staffMember) ?? 'unknown'})` : '(no Staff Member)';
  return `${who}, ${shift.date ?? '(no date)'} ${shift.start ?? '?'}-${shift.end ?? '?'}, ${shift.role ?? '(no Role)'}`;
}

function conversationOf(final: LoggedCall, answer: Answer): Message[] {
  return [...(bodyOf(final).messages ?? []), { role: 'assistant', content: answer.blocks }];
}

function blocksOf(message: Message): ContentBlock[] {
  return typeof message.content === 'string' ? [] : message.content;
}

function resultsById(messages: Message[]): Map<string, ContentBlock> {
  return new Map(
    messages.flatMap((message) =>
      blocksOf(message).flatMap((block) =>
        block.type === 'tool_result' && block.tool_use_id ? [[block.tool_use_id, block] as const] : [],
      ),
    ),
  );
}

function proposalLines(messages: Message[], names: Map<string, string>): string[] {
  const results = resultsById(messages);
  return messages.flatMap((message) =>
    message.role === 'assistant'
      ? blocksOf(message)
          .filter((block) => block.type === 'tool_use' && block.name === PROPOSE_SHIFT)
          .map((block) => {
            const result = block.id ? results.get(block.id) : undefined;
            const outcome = result
              ? `${result.is_error ? 'Skipped: ' : ''}${resultText(result.content)}`
              : 'no result recorded';
            return `  ${PROPOSE_SHIFT} ${proposalText(block.input, names)} -> ${outcome}`;
          })
      : [],
  );
}

function replyOf(answer: Answer): string {
  return answer.blocks
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('')
    .trim();
}

function tokensLine({ inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }: Usage, calls: number): string {
  return `Tokens over ${String(calls)} call${calls === 1 ? '' : 's'}: ${String(inputTokens)} in, ${String(outputTokens)} out, ${String(cacheReadTokens)} cache read, ${String(cacheWriteTokens)} cache write`;
}

type Group = [LoggedCall, ...LoggedCall[]];

function formatDraft(calls: Group): string {
  const [first] = calls;
  const final = calls.at(-1) ?? first;
  const prompt = promptOf(first) ?? '';
  const week = blockOf({ prompt, tag: 'week' });
  const names = staffNamesIn(prompt);
  const answers = calls.map(answerOf);
  const finalAnswer = answers.at(-1) ?? { blocks: [], usage: NO_USAGE };
  const reply = replyOf(finalAnswer);
  const proposals = proposalLines(conversationOf(final, finalAnswer), names);
  let usage = NO_USAGE;
  for (const answer of answers) {
    usage = addUsage(usage, answer.usage);
  }
  return [
    `Draft with AI, ${first.at}, ${bodyOf(first).model ?? 'unknown model'}`,
    `Venue: ${lineValue({ text: week, label: 'Venue' })}`,
    `Department: ${lineValue({ text: week, label: 'Department' })}`,
    `Week: ${lineValue({ text: week, label: 'Week' })}`,
    `Instruction: ${blockOf({ prompt, tag: 'instructions' }).trim() || '(none)'}`,
    'Shifts proposed:',
    ...(proposals.length > 0 ? proposals : ['  (none)']),
    `Claude's reply: ${reply || '(no text)'}`,
    tokensLine(usage, calls.length),
  ].join('\n');
}

function formatOther(call: LoggedCall): string {
  return `Not a Draft with AI call, ${call.at}, ${bodyOf(call).model ?? 'unknown model'}: skipped`;
}

function groupsOf(calls: LoggedCall[]): Group[] {
  const groups: Group[] = [];
  for (const call of calls) {
    const previous = groups.at(-1);
    const isSameDraft =
      previous !== undefined && isDraft(call) && isDraft(previous[0]) && promptOf(previous[0]) === promptOf(call);
    if (isSameDraft) {
      previous.push(call);
    } else {
      groups.push([call]);
    }
  }
  return groups;
}

export function parseLog(text: string): LoggedCall[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .flatMap((line) => {
      const call = loggedCallOf(parseJson(line));
      return call === null ? [] : [call];
    });
}

export function formatLog(calls: LoggedCall[], last?: number): string {
  const groups = groupsOf(calls);
  const shown = last === undefined ? groups : groups.slice(-last);
  if (shown.length === 0) {
    return 'No calls logged yet.';
  }
  return shown.map((group) => (isDraft(group[0]) ? formatDraft(group) : formatOther(group[0]))).join('\n\n');
}
