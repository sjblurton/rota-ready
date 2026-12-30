export const TOOL_NAMES = [
  'look',
  'click',
  'choose',
  'type',
  'press',
  'scroll',
  'back',
  'close_tab',
  'reload',
  'screen_size',
  'keep_picture',
  'report_screen',
  'report_problem',
  'read_ticket',
  'report_criterion',
  'given_picture',
  'report_picture',
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];
