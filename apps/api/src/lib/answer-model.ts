import Anthropic from '@anthropic-ai/sdk';

export interface AnswerRequest {
  system: string;
  prompt: string;
  signal: AbortSignal;
}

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

export type ToolCallsEnding = { ok: true; usage: TokensUsed } | { ok: false; error: unknown; usage: TokensUsed };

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
  streamAnswer(request: AnswerRequest): AsyncIterable<string>;
  callTool(request: ToolCallsRequest): Promise<ToolCallsEnding>;
}

class AnswerRefusedError extends Error {
  constructor() {
    super('The model declined to answer');
    this.name = 'AnswerRefusedError';
  }
}

export const DEFAULT_ASK_MODEL = 'claude-haiku-5-5';

export const DEFAULT_ASK_MAX_TOKENS = 400;

export const DEFAULT_DRAFT_MODEL = 'claude-sonnet-5-5';

const DRAFT_MAX_TOKENS = 16_000;

const SERVER_SIDE_FALLBACK_BETA = 'server-side-fallback-2026-07-01';

interface AnthropicAnswerModelOptions {
  apiKey: string;
  model: string;
  maxTokens: number;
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

export function anthropicAnswerModel({
  apiKey,
  model,
  maxTokens,
  draftModel,
  baseURL,
}: AnthropicAnswerModelOptions): AnswerModel {
  const client = new Anthropic({ apiKey, ...(baseURL && { baseURL }) });
  return {
    draftModel,
    async *streamAnswer({ system, prompt, signal }) {
      const stream = client.messages.stream(
        {
          model,
          max_tokens: maxTokens,
          thinking: { type: 'disabled' },
          system,
          messages: [{ role: 'user', content: prompt }],
        },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield event.delta.text;
        }
      }
      if ((await stream.finalMessage()).stop_reason === 'refusal') throw new AnswerRefusedError();
    },

    async callTool({ system, prompt, tool, maxTurns, signal, onToolCall }) {
      const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
      const tools: Anthropic.Beta.BetaTool[] = [
        {
          name: tool.name,
          description: tool.description,
          strict: true,
          input_schema: { type: 'object', ...tool.inputSchema },
        },
      ];
      let usage = NO_TOKENS_USED;
      try {
        for (let turn = 0; turn < maxTurns; turn += 1) {
          const stream = client.beta.messages.stream(
            {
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
            },
            { signal },
          );
          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          let stopping = false;
          for await (const event of stream) {
            if (event.type !== 'content_block_stop') continue;
            const block = stream.currentMessage?.content[event.index];
            if (block?.type !== 'tool_use' || block.name !== tool.name) continue;
            const outcome = await onToolCall(block.input);
            stopping ||= outcome.stop === true;
            results.push(toolResultOf(block.id, outcome));
          }
          const message = await stream.finalMessage();
          usage = addUsage(usage, message.usage);
          if (stopping || message.stop_reason !== 'tool_use' || results.length === 0) return { ok: true, usage };
          messages.push({ role: 'assistant', content: message.content }, { role: 'user', content: results });
        }
        return { ok: true, usage };
      } catch (error) {
        return { ok: false, error, usage };
      }
    },
  };
}
