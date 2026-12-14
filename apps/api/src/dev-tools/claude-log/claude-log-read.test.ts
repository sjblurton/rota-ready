import { beforeEach, describe, expect, it } from 'vitest';
import type { LoggedCall } from './claude-log-proxy.js';
import { formatLog, parseLog } from './claude-log-read.js';

const PROMPT = [
  '<week>',
  'Venue: The Red Lion',
  'Department: Kitchen',
  'Week: Mon 12 Jan 2026 to Sun 18 Jan 2026',
  '</week>',
  '',
  '<staff>',
  '- s1: Sam Jones; can work: Chef; usual Role: Chef',
  '- s2: Dan Price; can work: Chef; usual Role: Chef',
  '</staff>',
  '',
  '<instructions>',
  'Friday will be about a third busier',
  '</instructions>',
].join('\n');

const TUESDAY = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY = { staff_member: 's2', date: '2026-01-14', start: '22:30', end: 'close', role: 'Chef' };

function sse(event: string, data: object) {
  return `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`;
}

function streamOf(blocks: { text?: string; toolUse?: { id: string; input: object } }[], usage: object) {
  return (
    sse('message_start', { message: { usage } }) +
    blocks
      .map(({ text, toolUse }, index) =>
        toolUse
          ? sse('content_block_start', {
              index,
              content_block: { type: 'tool_use', id: toolUse.id, name: 'propose_shift', input: {} },
            }) +
            sse('content_block_delta', {
              index,
              delta: { type: 'input_json_delta', partial_json: JSON.stringify(toolUse.input) },
            })
          : sse('content_block_start', { index, content_block: { type: 'text', text: '' } }) +
            sse('content_block_delta', { index, delta: { type: 'text_delta', text: text ?? '' } }),
      )
      .join('') +
    sse('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 70 } })
  );
}

function call(request: object, response: string): LoggedCall {
  return { at: '2026-12-14T10:00:00.000Z', method: 'POST', path: '/v1/messages', status: 200, request, response };
}

const TOOLS = [{ name: 'propose_shift' }];

const FIRST_TURN = call(
  { model: 'claude-sonnet-5-5', tools: TOOLS, messages: [{ role: 'user', content: PROMPT }] },
  streamOf([{ toolUse: { id: 'toolu_1', input: TUESDAY } }, { toolUse: { id: 'toolu_2', input: WEDNESDAY } }], {
    input_tokens: 1200,
    cache_read_input_tokens: 800,
    cache_creation_input_tokens: 400,
    output_tokens: 1,
  }),
);

const SECOND_TURN = call(
  {
    model: 'claude-sonnet-5-5',
    tools: TOOLS,
    messages: [
      { role: 'user', content: PROMPT },
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 'toolu_1', name: 'propose_shift', input: TUESDAY },
          { type: 'tool_use', id: 'toolu_2', name: 'propose_shift', input: WEDNESDAY },
        ],
      },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'toolu_1', content: 'Added.', is_error: false },
          { type: 'tool_result', tool_use_id: 'toolu_2', content: 'Dan Price is unavailable.', is_error: true },
        ],
      },
    ],
  },
  streamOf([{ text: 'I added Sam on Tuesday. I have not re-checked Maximum Hours.' }], {
    input_tokens: 1500,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
    output_tokens: 1,
  }),
);

const OTHER_CALL = call(
  { model: 'claude-haiku-5-5', messages: [{ role: 'user', content: 'Who works most?' }] },
  streamOf([{ text: 'Sam.' }], { input_tokens: 10, output_tokens: 1 }),
);

describe('formatting a recorded draft', () => {
  let printed: string;

  beforeEach(() => {
    const log = [FIRST_TURN, SECOND_TURN].map((entry) => JSON.stringify(entry)).join('\n');
    printed = formatLog(parseLog(`${log}\n`));
  });

  it('names the Venue, Department and Week', () => {
    expect(printed).toContain('Venue: The Red Lion\nDepartment: Kitchen\nWeek: Mon 12 Jan 2026 to Sun 18 Jan 2026');
  });

  it('shows the instruction', () => {
    expect(printed).toContain('Instruction: Friday will be about a third busier');
  });

  it('shows a proposal that was added', () => {
    expect(printed).toContain('propose_shift s1 (Sam Jones), 2026-01-13 09:00-17:00, Chef -> Added.');
  });

  it('shows a proposal that was skipped, with the reason', () => {
    expect(printed).toContain(
      'propose_shift s2 (Dan Price), 2026-01-14 22:30-close, Chef -> Skipped: Dan Price is unavailable.',
    );
  });

  it("shows Claude's final reply", () => {
    expect(printed).toContain("Claude's reply: I added Sam on Tuesday. I have not re-checked Maximum Hours.");
  });

  it('adds up the tokens of both turns', () => {
    expect(printed).toContain('Tokens over 2 calls: 2700 in, 140 out, 800 cache read, 400 cache write');
  });

  it('prints the draft once', () => {
    expect(printed.match(/Draft with AI/g)).toHaveLength(1);
  });
});

describe('formatting the last draft of a log that starts with a call that is not a draft', () => {
  it('leaves out the call before it', () => {
    expect(formatLog([OTHER_CALL, FIRST_TURN, SECOND_TURN], 1)).not.toContain('Not a Draft with AI call');
  });

  it('still prints the draft', () => {
    expect(formatLog([OTHER_CALL, FIRST_TURN, SECOND_TURN], 1)).toContain('Draft with AI');
  });
});

describe('formatting a log with a call that is not a draft', () => {
  it('skips it without formatting it', () => {
    expect(formatLog([OTHER_CALL])).toBe(
      'Not a Draft with AI call, 2026-12-14T10:00:00.000Z, claude-haiku-5-5: skipped',
    );
  });
});

describe('reading a log whose last line was cut short', () => {
  it('skips the cut line and keeps the whole ones', () => {
    expect(parseLog(`${JSON.stringify(OTHER_CALL)}\n{"at":"2026-12-14`)).toEqual([OTHER_CALL]);
  });
});

describe('formatting an empty log', () => {
  it('says nothing is logged', () => {
    expect(formatLog([])).toBe('No calls logged yet.');
  });
});
