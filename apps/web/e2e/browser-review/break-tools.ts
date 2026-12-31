import { AWKWARD } from './awkward-input.ts';
import type { Brief } from './brief.ts';
import { listed } from './listed.ts';
import { tool, type Tool } from './mcp-server.ts';
import type { Breakage } from './outage.ts';
import { checkIsBreaking } from './report-rules.ts';
import { TRIED, type Findings } from './report.ts';
import { breakInput, doubleClickInput, noInput, pasteInput, screenInput } from './tool-inputs.ts';
import type { ToolName } from './tool-names.ts';

type Shown = ReturnType<Tool['call']>;

export type BreakControls = {
  paste: (text: string) => Shown;
  doubleClick: (at: { x: number; y: number }) => Shown;
  openTab: () => Shown;
  switchTab: () => Shown;
  breakRequests: (breakage: Breakage) => Shown;
  focused: () => Shown;
};

type BreakToolsArguments = {
  screens: Brief['screens'];
  findings: Findings;
  isOffline: () => boolean;
  controls: BreakControls;
};

export function breakTools(given: BreakToolsArguments): Tool<ToolName>[] {
  const { screens, findings, isOffline, controls } = given;

  type TryingArguments = { screen: number; what: string; act: () => Shown };

  async function trying({ screen, what, act }: TryingArguments) {
    listed(screens, screen, 'screen');
    const shown = await act();
    findings.tried.add(`${screen}:${what}`);
    return shown;
  }

  const locked: Tool<ToolName>[] = [
    tool({
      name: 'paste',
      description: `Paste awkward text where the cursor is. what is one of: ${Object.keys(AWKWARD).join(', ')}.`,
      input: pasteInput,
      call: ({ what }) => controls.paste(AWKWARD[what]),
    }),
    tool({
      name: 'double_click',
      description: 'Press a point twice, as quickly as somebody double-clicking.',
      input: doubleClickInput,
      call: (at) => controls.doubleClick(at),
    }),
    tool({
      name: 'open_tab',
      description:
        'Open the page you are on in a second tab, signed in as you are, and move to it. screen: the screen from your list you are testing.',
      input: screenInput,
      call: ({ screen }) => {
        if (isOffline()) {
          throw new Error('Not opened: the browser is offline. Call mend_requests first.');
        }
        return trying({ screen, what: TRIED.secondTab, act: controls.openTab });
      },
    }),
    tool({
      name: 'switch_tab',
      description: 'Move to the next open tab, as somebody coming back to it.',
      input: noInput,
      call: () => controls.switchTab(),
    }),
    tool({
      name: 'break_requests',
      description:
        'From now until mend_requests, make what the app sends to its server fail or hang. how: "fail" drops the connection, "hang" never answers. which: "all" for a lost or stuck connection (with "fail" the browser goes offline), "server" for everything failing while the browser is still online, as when the app\'s server is down, "saving" for only what it sends to change something, "loading" for only what it fetches to show.',
      input: breakInput,
      call: ({ screen, ...breakage }) =>
        trying({ screen, what: breakage.how, act: () => controls.breakRequests(breakage) }),
    }),
    tool({
      name: 'focused',
      description: 'Be told what has the keyboard focus now. screen: the screen from your list you are testing.',
      input: screenInput,
      call: ({ screen }) => trying({ screen, what: TRIED.focused, act: controls.focused }),
    }),
  ];

  return locked.map((one) => ({
    ...one,
    call: async (input: unknown) => {
      checkIsBreaking(findings);
      return one.call(input);
    },
  }));
}
