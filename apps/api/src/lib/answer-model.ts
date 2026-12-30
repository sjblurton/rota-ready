import Anthropic from '@anthropic-ai/sdk';

export interface ModelTool {
  name: string;
  description: string;
  inputSchema: { [key: string]: unknown };
}

export interface ToolCallOutcome {
  accepted: boolean;
  reply: string;
  stop?: boolean;
}

export interface TokensUsed {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export const NO_TOKENS_USED: TokensUsed = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

export type ToolCallsEnding =
  | { ok: true; usage: TokensUsed; reply: string | null; replyError?: unknown }
  | { ok: false; error: unknown; usage: TokensUsed };

export interface ToolCallsRequest {
  system: string;
  prompt: string;
  tool: ModelTool;
  maxTurns: number;
  signal: AbortSignal;
  onToolCall: (input: unknown) => Promise<ToolCallOutcome>;
}

export interface AnswerModel {
  draftModel: string;
  callTool(request: ToolCallsRequest): Promise<ToolCallsEnding>;
}

export const DEFAULT_DRAFT_MODEL = 'claude-sonnet-5-5';

const DRAFT_MAX_TOKENS = 16_000;

const SERVER_SIDE_FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const TOOL_REMOVAL_BETA = 'inline-tools-2026-09-15';

const REPLY_ONLY_MAX_TOKENS = 4000;
const REPLY_ONLY_TIMEOUT_MS = 60_000;

interface AnthropicAnswerModelOptions {
  apiKey: string;
  draftModel: string;
  baseURL?: string | undefined;
}

function toolResultOf(id: string, outcome: ToolCallOutcome): Anthropic.Beta.BetaToolResultBlockParam {
  return { type: 'tool_result', tool_use_id: id, content: outcome.reply, is_error: !outcome.accepted };
}

function addUsage(total: TokensUsed, usage: Anthropic.Beta.BetaUsage): TokensUsed {
  return {
    inputTokens: total.inputTokens + usage.input_tokens,
    outputTokens: total.outputTokens + usage.output_tokens,
    cacheReadTokens: total.cacheReadTokens + (usage.cache_read_input_tokens ?? 0),
    cacheWriteTokens: total.cacheWriteTokens + (usage.cache_creation_input_tokens ?? 0),
  };
}

type RunTurnsArguments = {
  client: Anthropic;
  draftModel: string;
  request: ToolCallsRequest;
  tally: { usage: TokensUsed };
};

function finalReplyOf({ stop_reason: stopReason, content }: Anthropic.Beta.BetaMessage) {
  if (stopReason !== 'end_turn') {
    return null;
  }
  const reply = content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  return reply.trim() || null;
}

function withoutTool(name: string): Anthropic.Beta.BetaMessageParam {
  return {
    role: 'system',
    content: [
      { type: 'tool_removal', tool: { type: 'tool_reference', name } },
      { type: 'text', text: 'You can add no more Shifts. Reply to the Owner now.' },
    ],
  };
}

type ReplyWithoutToolArguments = {
  client: Anthropic;
  turn: Anthropic.Beta.MessageCreateParamsNonStreaming;
  toolName: string;
  signal: AbortSignal;
  tally: { usage: TokensUsed };
};

async function replyWithoutTool({ client, turn, toolName, signal, tally }: ReplyWithoutToolArguments) {
  try {
    const stream = client.beta.messages.stream(
      {
        ...turn,
        max_tokens: REPLY_ONLY_MAX_TOKENS,
        betas: [SERVER_SIDE_FALLBACK_BETA, TOOL_REMOVAL_BETA],
        messages: [...turn.messages, withoutTool(toolName)],
      },
      { signal: AbortSignal.any([signal, AbortSignal.timeout(REPLY_ONLY_TIMEOUT_MS)]) },
    );
    const message = await stream.finalMessage();
    tally.usage = addUsage(tally.usage, message.usage);
    return { reply: finalReplyOf(message) };
  } catch (error) {
    return { reply: null, replyError: error };
  }
}

async function runTurns({ client, draftModel, request, tally }: RunTurnsArguments) {
  const { system, prompt, tool, maxTurns, signal, onToolCall } = request;
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
  const tools: Anthropic.Beta.BetaTool[] = [
    {
      name: tool.name,
      description: tool.description,
      strict: true,
      input_schema: { type: 'object', ...tool.inputSchema },
    },
  ];
  const turn: Anthropic.Beta.MessageCreateParamsNonStreaming = {
    model: draftModel,
    max_tokens: DRAFT_MAX_TOKENS,
    betas: [SERVER_SIDE_FALLBACK_BETA],
    fallbacks: 'default',
    cache_control: { type: 'ephemeral' },
    output_config: { effort: 'medium' },
    system,
    tools,
    tool_choice: { type: 'auto' },
    messages,
  };
  for (let turnsTaken = 0; turnsTaken < maxTurns; turnsTaken += 1) {
    const stream = client.beta.messages.stream(turn, { signal });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    let isStopping = false;
    for await (const event of stream) {
      if (event.type !== 'content_block_stop') {
        continue;
      }
      const block = stream.currentMessage?.content[event.index];
      if (block?.type !== 'tool_use' || block.name !== tool.name) {
        continue;
      }
      const outcome = await onToolCall(block.input);
      isStopping ||= outcome.stop === true;
      results.push(toolResultOf(block.id, outcome));
    }
    const message = await stream.finalMessage();
    tally.usage = addUsage(tally.usage, message.usage);
    if (isStopping || message.stop_reason !== 'tool_use' || results.length === 0) {
      return { reply: finalReplyOf(message) };
    }
    messages.push({ role: 'assistant', content: message.content }, { role: 'user', content: results });
  }
  return replyWithoutTool({ client, turn, toolName: tool.name, signal, tally });
}

export function anthropicAnswerModel({ apiKey, draftModel, baseURL }: AnthropicAnswerModelOptions): AnswerModel {
  const client = new Anthropic({ apiKey, ...(baseURL && { baseURL }) });
  return {
    draftModel,
    async callTool(request) {
      const tally = { usage: NO_TOKENS_USED };
      try {
        const finished = await runTurns({ client, draftModel, request, tally });
        return { ok: true, usage: tally.usage, ...finished };
      } catch (error) {
        return { ok: false, error, usage: tally.usage };
      }
    },
  };
}
