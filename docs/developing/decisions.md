# Decisions

This page is for anyone asking why something is built the way it is. Each line says what one ADR, or architecture decision record, decided, and whether a later one replaced it.

| ADR | What it decided |
| --- | --- |
| [0001](../adr/0001-venue-membership-and-404-scoping.md) | Access goes through a list of each Venue's members. Anything outside your Venue is "not found" (a 404) |
| [0002](../adr/0002-staff-link-tokens-hashed-and-encrypted.md) | A Staff Link's secret is stored twice: scrambled for good, to look it up, and locked with a key, to show it again |
| [0003](../adr/0003-shift-times-utc-week-by-start-in-venue-timezone.md) | Shift times are stored in one time zone for everyone (UTC). A Shift's day and week come from its start in the Venue's timezone |
| [0004](../adr/0004-stack.md) | The stack: a Vite single-page app with React Compiler, Express and Prisma on Supabase, and email sent the standard way (SMTP) |
| [0005](../adr/0005-i18n-english-only-with-typed-keys.md) | All screen text goes through translation keys, and API errors send a code, not a message |
| [0006](../adr/0006-hosting-on-render-with-migrations-from-github-actions.md) | Render hosts the app, on one address. GitHub Actions runs migrations before each deploy |
| [0007](../adr/0007-forms-with-react-hook-form-and-shared-zod-schemas.md) | Forms use React Hook Form and the same Zod schemas as the API |
| [0008](../adr/0008-feature-folders-for-apps-web.md) | The web app has a folder per area of the glossary. 0018 changed the layout inside each |
| [0009](../adr/0009-where-errors-show.md) | An error shows where you can fix it, and never reveals which accounts exist |
| [0010](../adr/0010-api-feature-folders-with-layers.md) | API code is split into router, controller, service and data layers. 0019 replaced its folder layout |
| [0011](../adr/0011-no-code-comments.md) | No comments in code. Replaced by 0027 |
| [0012](../adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md) | How Ask about this week streamed answers. The feature is gone, but Draft with AI keeps the streaming and the swappable AI model |
| [0013](../adr/0013-departments-split-a-venue-into-rotas.md) | A Venue has one or more Departments, each with its own Rota. 0016 changed Special Day hours |
| [0014](../adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md) | Colours that mark a state come with a label, icon or shape, and tests check they can be read |
| [0015](../adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md) | Draft with AI proposes one Shift at a time. The API checks it, then saves or skips it |
| [0016](../adr/0016-special-days-set-hours-per-department.md) | A Special Day can set each Department's hours |
| [0017](../adr/0017-private-child-folders-and-one-component-per-file.md) | Private child folders and one component per file. 0018 (web) and 0019 (API) replaced the folders |
| [0018](../adr/0018-web-kind-folders-with-one-folder-per-item.md) | In the web app, each item has its own folder, inside a folder for its kind |
| [0019](../adr/0019-api-one-private-folder-per-endpoint.md) | Each API endpoint has a private folder. 0021 and 0024 replaced parts |
| [0020](../adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md) | Each endpoint declares a contract that mounts it, checks its input and writes its API docs |
| [0021](../adr/0021-api-routes-and-modules.md) | The API splits into `routes/` and shared `modules/`. 0024 moved some tests |
| [0022](../adr/0022-usage-and-errors-recorded-in-our-own-postgres.md) | Usage and errors are recorded in our own database, and only the Operator reads them |
| [0023](../adr/0023-rota-history-points-at-things-by-id.md) | Rota history refers to people and Shifts by ID, so deleting one doesn't delete the history |
| [0024](../adr/0024-api-endpoint-folders-hold-four-files-and-helper-folders.md) | An endpoint folder holds four main files, with helpers and whole-endpoint tests in their own folders, and a unit test beside its file |
| [0025](../adr/0025-shared-source-grouped-by-subject.md) | Shared code is grouped by subject, with each unit test beside its file |
| [0026](../adr/0026-dialogs-our-bricks-over-shadcn-a-global-confirm-dialogs-own-their-open-state.md) | Dialogs use our own building blocks and one shared confirm box, and hold their own open state |
| [0027](../adr/0027-comments-are-a-last-resort-that-review-challenges.md) | Comments are a last resort, and review challenges each one |
| [0028](../adr/0028-dialog-and-sheet-parts-get-their-look-from-bricks.md) | Dialog and side panel parts get their look from our building blocks, not from edits to shadcn's files |
| [0029](../adr/0029-the-public-demo-uses-anonymous-sign-ins-and-copies-a-template-venue.md) | Proposed: a public demo with no sign-up. The app would still make each visitor a User, and give them a copy of one Venue |
| [0030](../adr/0030-fairness-the-server-does-the-sums.md) | Draft with AI is fair in a fixed order, and the server does the sums, not the AI |
