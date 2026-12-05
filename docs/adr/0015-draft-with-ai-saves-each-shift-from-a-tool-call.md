# Draft with AI saves each Shift from a tool call as it arrives, checked against the database at that moment

Draft with AI (#188, first slice #203) lets the Owner of a Preview Venue have one Department's Draft Week filled in by Claude. The request is `POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft` with optional `{ instructions }` (up to 1,000 characters, trimmed, never stored), and the answer streams back as server-sent events over the POST, as ADR-0012 set out for Ask about this week:

- `event: shift` with the saved Shift, in the same shape as the Rota API's Shifts
- `event: done` with `{}` when the model has finished
- `event: error` with `{ "code": "draft_failed" }` if the model call fails partway
- `: ping` while the model is quiet

Anything that fails before streaming starts is an ordinary status with `{ code }`: `404` for another Venue's Week or Department (ADR-0001), `400` for instructions that are too long, `503 draft_unavailable` when the feature is off, `409 rota_already_published` for a Published Week, and `409 shift_started` for a Week that has started.

**Claude proposes Shifts through one tool, and Rota Ready decides.** The model gets a single strict client tool, `propose_shift`, taking a Staff Member's short key (`s1`, `s2`…), the date, start and end times (or `close` for Until Close) and the Role's name, with `tool_choice: auto` and the prompt telling it to use the tool. Each call is handled as soon as its `content_block_stop` arrives, not when the turn ends: the input is parsed with the shared Zod schema, checked against the Week as it is in the database at that moment (inside the Week, not started, the Rota still a Draft, the Staff Member not archived, the Role one of this Department's and not archived (whether the Staff Member works that Role is left to #205), a close to end at, no overlap with any of that Staff Member's Shifts in any Department), and then saved in its own transaction and streamed straight away. A proposal that fails a check is skipped. At the end of each turn the model gets one `tool_result` per call: "Added." or `is_error` with the reason in English, so it can propose something else in the next turn. Later tickets add the full rules (#205), the full prompt (#206) and the limits (#204).

Because each check reads the database when the proposal arrives, a Shift the Owner adds while a draft runs is respected, and the AI can never edit or delete a Shift: the only write it can cause is creating one that passed the checks. Eager input streaming stays off, so the API validates each tool input against the strict schema before Rota Ready sees it, and a half-made input is still caught by the shared schema.

**The model seam grows a method, not a new seam.** `createApp`'s `answerModel` gains `callTool({ system, prompt, tool, maxTurns, signal, onToolCall })`. In production it runs Anthropic's streaming beta Messages API in a loop for at most 3 turns, with `claude-sonnet-5-5` (`DRAFT_MODEL`) at effort `medium`, `max_tokens` 16,000 per turn, and server-side refusal fallbacks (`fallbacks: "default"`). A turn that ends for any reason other than `tool_use`, or with no tool calls, ends the draft. It returns `{ ok }` instead of throwing, as ADR-0010 asks of outside calls, so the service never needs a `try`. API tests pass in a scripted model that proposes given inputs turn by turn, fails, or waits to be aborted; the journey points the real SDK at the local Anthropic stub, which streams `tool_use` blocks for the first Staff Member it finds in the prompt.

**Every draft is recorded** in a `draft_runs` table: Venue, Department, User, Week, started at, Shifts added, Shifts skipped, and the outcome (`done`, `stopped` or `failed`, empty while it runs). Ask kept its rate limit in memory (ADR-0012); drafting keeps its runs in Postgres so the monthly limit in #204 survives deploys and draft quality can be judged later.

**Stop keeps the Shifts.** Stop in the panel aborts the `fetch`; the response's `close` aborts the Claude call, so nothing more is paid for, and the run is recorded as `stopped`. Every Shift already saved stays, because each was saved on its own. After Stop or an error the web app refetches the Rota, in case a Shift was saved after the last event it read.

**Screen readers and keyboard** follow ADR-0012: a plain `aria-live="polite"` region announces "Reading your Rota…" when the draft starts and the outcome once at the end, never each Shift; focus goes back to the instructions box after Draft, Stop and Retry. Errors show in the panel with Retry for `draft_failed`, `internal_error` and dropped connections; Retry sends the same instructions again and fills around what is already there.

## Considered Options

- **Structured output: one JSON list of Shifts at the end**: simplest to validate. But nothing appears until the whole Week is written, which can take a minute, and Stop would lose everything. Rejected.
- **Saving the turn's Shifts together when it ends**: one transaction per turn. But the Owner waits for the whole turn, and one bad proposal would need special handling to save the rest. Rejected.
- **Letting the model call the Rota API's own Shift routes**: no new code path. But the model would need IDs and an auth token, and refusals would be HTTP codes, not reasons it can act on. Rejected.
- **Eager input streaming on**: inputs arrive sooner. But the API stops validating them, each Shift's input is small, and a Shift is only saved once its block is complete anyway. Rejected.
- **Staff Members by name or ID in the tool**: names collide and IDs must never reach the prompt (ADR-0012's privacy rule). Short keys mapped back on the server. Chosen.
