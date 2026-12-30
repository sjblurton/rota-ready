# Try Draft with AI

This page is for developers working on Draft with AI, where Claude, an AI model, adds Shifts to a Week's rota. By the end you'll have run a draft and read what was sent and answered.

Each draft calls the real Claude API, Anthropic's paid service. Use a key with a spend limit.

## Turn it on

1. In `.env`, set your key and switch the feature on:

   ```sh
   ANTHROPIC_API_KEY=<your key>
   DRAFT_ENABLED=true
   ```

2. Start the app again. It prints `Draft with AI: on for Preview Venues`.
3. Sign in as `dev@seeded.com`, password `seeded`. [The Red Lion](busy-venue.md) is already on the Preview Plan, which Draft with AI needs.
4. Choose **Next Week** twice, to reach the Draft.
5. Choose **Draft with AI**, then **Draft**. The button only shows on a Draft Week that hasn't started.

A Venue gets 20 drafts a month, and each person 5 every 10 minutes. `.env.example` shows how to change these and the model.

To see what each draft cost, run:

```sh
pnpm --filter @rota-ready/api draft:cost
```

## Read what Claude was sent

A proxy, a small program that sits between the API and Claude, can log every call. It doesn't log headers, so your key stays out of the log.

1. Start it in its own terminal. It listens on port 8787, or another with `--port <port>`.

   ```sh
   pnpm dev:claude-log
   ```

2. In `.env`, uncomment `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` and start the app again.
3. Draft a Week.
4. Read the last draft:

   ```sh
   pnpm dev:claude-log read --last 1
   ```

   It shows your instruction, each Shift Claude proposed and whether it was added or why not, Claude's reply, and the tokens used.

5. Comment the line out again and stop the proxy.

The log is in `.claude-log/`, which Git ignores. It holds Staff Members' names, so only use it with made-up data, and delete the folder when you're done.

[The decision record](../adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md) explains how Draft with AI checks each Shift before saving it.
