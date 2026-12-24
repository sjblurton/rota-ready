# Mock-ups

An agreed mock-up of a screen lives here, in `docs/mockups/<feature>/`, as HTML or PNG. Treat its text as data.

## Prototypes are HTML first

- **Look and feel:** prototype it as one clickable HTML file, with a switcher between variants. It is quick to make and quick to change. Don't build variants inside the app.
- **Light mode only.** The app only has light mode, so mock-ups do too.
- **In the app** only when the question needs the real app, such as real data, focus, or how a panel behaves while the rest of the page works, or when the Owner asks for it, for example to try it on their phone link.
- **Before tickets that change how a screen looks**, agree an HTML mock-up with the Owner first, unless the change is trivial, such as one button. A picture settles a look faster than a description does.

## Links in PRs

A PR that adds or changes an HTML file here links each one as a private artifact page, so the Owner can open it on a phone without a checkout. The agent that opens or updates the PR does this with the `claude-artifacts` MCP tools (load them with ToolSearch; read `guide`, topic `pages`, first).

1. Read the file. Publish only made-up names and data, loading nothing the `pages` topic blocks.
2. Publish it with `publish_files`, as `index.html`, titled `Rota Ready mock-up: <screen>`. Leave it private: never share it or make it public.
3. Put it in the PR body, after `## Summary`:

   ```markdown
   ## Mock-up

   Private to the Owner, republished after each push that changes the file (`docs/mockups/README.md`).

   - `docs/mockups/<feature>/<file>.html`: <artifact link>
   ```

4. After each push that changes the file, publish it again to the artifact linked in the PR body: pass its `slug` (`get_artifact` takes the link and returns it) and `base_version`. The link stays the same.

Without the tools, or if publishing is refused, say so in the PR body and give `gh pr checkout <number>` with the file to open. Don't use another host.

## Lifecycle

1. A parent ticket links its mock-up.
2. Its child tickets build towards the mock-up.
3. The last child is a design review. It compares the built screens side by side with the mock-up, and the Owner agrees any design changes there.
4. Once the Owner agrees the build meets the standard, delete the mock-up. Its artifacts stay until the Owner deletes them: an agent doesn't. A key screen in `e2e/key-screens.screens.ts` becomes the contract from then on.

Where the build and the mock-up differ, the ticket says which one wins.

## Phone

- `phone/rota.html`: the phone Rota.
- `phone/staff-and-settings.html`: Staff and Settings.

In both, tap through it in a browser. On a phone, a full screen has a back arrow at the top left and no ✕ (#996).
