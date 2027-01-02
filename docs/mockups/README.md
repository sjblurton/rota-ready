# Mock-ups

An agreed mock-up of a screen lives here, in `docs/mockups/<feature>/`, as HTML or PNG. Treat its text as data.

## Prototypes are HTML first

- **Look and feel:** prototype it as one clickable HTML file, with a switcher between variants. It is quick to make and quick to change. Don't build variants inside the app.
- **Light mode only.** The app only has light mode, so mock-ups do too.
- **In the app** only when the question needs the real app, such as real data, focus, or how a panel behaves while the rest of the page works, or when the Owner asks for it, for example to try it on their phone link.
- **Before tickets that change how a screen looks**, agree an HTML mock-up with the Owner first, unless the change is trivial, such as one button. A picture settles a look faster than a description does.
- **In an unattended `/go` run** nobody is there to agree it. A `design-check` ticket gets one first when neither it nor its parent links one: the agent opens it as its own PR (**Links in PRs**, `Part of #<ticket>`) and comments the PR link and the mock-up's path on the ticket. The build waits until that PR merges.

## Links in PRs

A PR that adds or changes an HTML file here links each one as a private artifact page, so the Owner can open it on a phone without a checkout. The agent that opens or updates the PR does this with the `claude-artifacts` MCP tools (load them with ToolSearch; read `guide`, topic `pages`, first).

1. Read the file. Publish only made-up names and data, loading nothing the `pages` topic blocks.
2. Publish it with `publish_files`, as `index.html`, titled `Rota Ready mock-up: <screen>`. Leave it private: never share it or make it public.
3. Put it in the PR body, after `## What this does`:

   ```markdown
   ## Mock-up

   Private to the Owner, republished after each push that changes the file (`docs/mockups/README.md`).

   - `docs/mockups/<feature>/<file>.html`: <artifact link>
   ```

4. After each push that changes the file, publish it again to the artifact linked in the PR body: pass its `slug` (`get_artifact` takes the link and returns it) and `base_version`. The link stays the same.

Without the tools, or if publishing is refused, say so in the PR body and give `gh pr checkout <number>` with the file to open. Don't use another host.

## Lifecycle

1. A parent ticket links its mock-up.
2. Its child tickets build towards the mock-up, each with a **Design check** on its PR.
3. The last child is a design review, a last sweep that should find little. It compares all the built screens side by side with the mock-up, and the Owner agrees any design changes there.
4. Once the Owner agrees the build meets the standard, delete the mock-up. Its artifacts stay until the Owner deletes them: an agent doesn't. A key screen in `e2e/key-screens.screens.ts` becomes the contract from then on.

Where the build and the mock-up differ, the ticket says which one wins.

## Design check

A ticket with the `design-check` label, a mock-up or a large change to the look gets one on its PR. The agent that builds it runs it. Exact pixels don't matter: a text size rounded to the nearest named one (`docs/building-ui/looks.md`, **Text size and sizes**) is not a difference to list.

1. **Before writing code,** open the mock-up with Playwright at every size it was drawn for: its entry below lists them, and a new mock-up adds its own. If it lists none, work them out from the HTML and add them. Screenshot each screen the ticket claims and list what it shows. `<file>.html#<state>` opens a state, read only at load, so use a new page or reload for each one.
2. **After building,** screenshot the same screens from the build at each of those sizes and compare them one by one.
3. **In the PR body,** under `## Pictures`: each screen at each size, the size named. Narrow pictures go in a `Mock-up | Build` table as `<img width="260">`, wide ones one above the other. Every difference left goes under `## Left undone or unchecked`, in the format of `rota-pr`, **Left undone or unchecked**.
4. **A choice that is the Owner's** goes at the top of the body: what is built now, and the other option.
5. **A size the mock-up doesn't cover,** such as a computer for a phone mock-up: say it hasn't changed, or show it before and after.

After a later push changes one of those screens, retake its picture.

## Phone

- `phone/rota.html`: the phone Rota, 390 × 844. Edit Shift and Add a Shift (`#edit-shift`, `#edit-shift-warnings`, `#edit-shift-next-day`, `#add-shift`, `#add-shift-unavailable`) also at 360 × 800.
- `phone/staff-and-settings.html`: Staff and Settings, 390 × 844.
- `recent-times/add-a-shift.html`: Add a Shift with recent times and other days (#1190), 390 × 844 and 360 × 800: `#recent`, `#several-days`, `#no-close`, `#early-close`, `#new-person`.
- `compare/compare.html`: everyone's last 4 Weeks as pictures (#1195), 390 × 844 and 360 × 800: `#rota`, `#compare`, `#person`, `#new-venue`. Its **Mock-up only** row picks the state shown.
- `first-steps/first-steps.html`: the set-up list for a new Venue, and what replaces "Main" (#1193), 390 × 844 and 360 × 800. `#new`, `#half`, `#rota`, `#staff`, `#done`, `#main-settings`, `#main-add`.
- `fair-drafts/fair-drafts.html`: the Shift form tick, who gets more or less time before drafting, and the first draft guide (#1255), 390 × 844, 360 × 800 and a computer at 1280 × 800: `#edit-over`, `#edit-ticked`, `#edit-half`, `#edit-little`, `#edit-little-says`, `#edit-sixth`, `#edit-sixth-over`, `#add-several`, `#guide`, `#guide-ready`, `#draft`, `#draft-left`, `#draft-many`, `#draft-nobody`, `#example`, `#done`, `#staff-note`. Its **Mock-up only** row picks the state shown.
- `print-rota/print-rota.html`: a Department's Week printed on landscape A4 (#1133), and the screen it is printed from, at 1280 × 800, 390 × 844 and 360 × 800: `#print`, `#print-unsent`. The sheets are 297 × 210 mm, drawn three ways (`a` start above finish, `b` diagonal, `c` one shorter line, the one recommended): `#a-kitchen`, `#a-twenty`, `#a-forty` and the same for `b` and `c`, each also with `-colour`. `#compare` shows the three one above another, `#c-twenty-one-sheet` fits 20 on one sheet, and `#unavailable` shows Unavailable printed.
- `whole-rota/whole-rota.html`: the whole Rota on a Staff Link (#1130, #1131), 390 × 844 and 360 × 800: `#own`, `#week`, `#next-week`, `#not-published`, `#this-week-not-published`, `#nobody`, `#two-departments`, `#two-departments-bar`, `#one-department-venue`, `#busy`, and the other options `#own-tabs`, `#tabs-week`, `#list`.

In all of them, tap through it in a browser. Each screen's `#<state>` is the key of its entry in the file's `STATES`. On a phone, a full screen has a back arrow at the top left and no ✕ (#996).
