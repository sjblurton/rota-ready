## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on sjblurton/rota-ready, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Prose others read

Write prose other people read through the `unslop` skill.

## React

- The React Compiler is on (ADR-0004). Don't add `useMemo`, `useCallback` or `React.memo` by default. Only add one when the compiler isn't enough, and say why in the PR description.
- Follow the Rules of React: components and hooks are pure, so never mutate props, state or values used in render while rendering. `eslint-plugin-react-hooks` enforces this as errors; fix the code rather than disabling the rule.
- Before adding or changing a component, read `docs/building-ui.md`: compose shadcn components rather than wrapping them, and give product components a closed API.
- Before writing or changing a hook, or moving a component's logic into one, read `.claude/skills/writing-hooks/SKILL.md`: one concern per hook, composed by one exported hook.
- One component per `.tsx` file and hooks in `.ts` files. In `apps/web`, each item has its own folder inside a kind folder (`components/`, `hooks/`, `queries/`, `utils/`, `schemas/`), and the rest of that folder is private to its main file. An item only one other item uses lives inside that item's folder (ADR-0018). `src/shadcn/` is the shadcn CLI's: never edit it by hand.

## Database migrations

Read ADR-0006 before writing one. Every new migration runs in a transaction, so wrap what Prisma generates:

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
-- the statements Prisma generated
COMMIT;
```

`pnpm lint:migrations` checks the wrapper and lints new migrations with squawk. `pnpm test:migrations` runs `main`'s API tests against your migrations, to prove the running API still works with them. `pnpm db:check-migrations` fails when the migrations don't produce exactly `schema.prisma`. Write changes the running API can live with: add first, and remove in a later deploy. To drop a column, first remove it from `schema.prisma` with no migration and deploy that, because Prisma reads every declared column; drop it in a later PR. When a statement must break a rule on purpose, put `-- squawk-ignore <rule>` above that statement only, and link the earlier deployed PR in the PR description.

## AI features

When a change touches an AI feature's prompt, tools or replies, test it live through `pnpm dev:claude-log` (README, *Draft with AI*), and read every call with `pnpm dev:claude-log read` before and after each prompt change: what Claude was sent, what it proposed, and its final reply. Live calls cost money, so ask the user before making them, and ask them to uncomment `ANTHROPIC_BASE_URL` in `.env`. Tests use the scripted model.

## i18n

All UI text through `t()`; dates through the shared format helpers in `packages/shared`. API errors return `{ code }`, never an English message.

## Environment variables

Every new env var goes into `.env.example` with a comment: what it does, its default, and whether it is required. Comment it out when it is optional. `apps/api/src/env-example/env-example.test.ts` fails, naming the variable, when source reads one that `.env.example` doesn't list. It finds `process.env.NAME`, `process.env['NAME']`, `import.meta.env.NAME`, destructuring, `loadEnv(...).NAME` and names passed to `requiredEnv` or `wholeNumberAboveZero`; use one of those forms.

## Help pages

`/help` is one card per task, then a small Plans card. Each task has its own page at `/help/<task>`: a title, 3 to 6 numbered one-line steps, each with a screenshot, and a Tips box. The task list is `apps/web/src/features/help/utils/help-tasks/help-tasks.ts`, and the slug-to-page map is `pages` in `apps/web/src/features/help/components/help-task-page/help-task-page.tsx`. Each screen a task page covers carries a `HelpLink` (`features/help/components/help-link/help-link.tsx`, which takes the task slug) that opens the page in a new tab, so the Owner keeps what they were doing. The link for a whole tab of the Venue is a `PageHelpLink`, which puts it in the same place on every tab. A new task page adds its link to its screen.

Rules for every help page:

- No page has sign-up steps: not creating the account, confirming the email, or naming the Venue on the screen straight after sign-up. A page covers one task on the screens an Owner already has.
- A Tip must give the Owner something to do. Make a step of anything that is part of the task, and drop a tip that only warns or explains.
- The page opens with one whole-screen picture, `<task>-overview.png`, with every step's number ringed on the screen where the task happens, then the per-step close-ups. The suite takes it once with `expectHelpOverview`; the test draws the rings, never the app. When a step's element only shows after an earlier step, such as a dialog, ring what is visible on the main screen and leave that step's ring off.

A page owns four things, so two page PRs never conflict:

- its component folder, `help-task-page/<task>-page/<task>-page.tsx`, which gives `HelpTaskSteps` its steps and tips
- its `help.<task>` block of keys in `en.json` (steps in `steps`, Tips in `tips`, bold with `**`)
- its screens suite, `apps/web/e2e/help/<task>.screens.ts`, an `expectHelpOverview` for the whole screen, then one `expectHelpScreenshot` per step
- its screenshot folder, `apps/web/e2e/__screens__/help/<task>/<task>-step-<n>.png` and `<task>-overview.png`

CI takes the screenshots and commits the ones that changed to the PR, like the key screens (`docs/testing-and-ci.md`, **Help screens**), so a PR that moves a button updates its help picture. The step text doesn't update itself: when a change alters a screen a help page shows, or adds something a new Owner needs, update that page's steps and screens suite in the same PR, and `apps/web/e2e/getting-started.e2e.ts`.

## Testing

Every Vitest and Playwright test follows `.claude/skills/scenario-tests/SKILL.md`, including its *Rota Ready specifics* section (no fakes of our own system, a cross-venue 404 test for each venue route, real Postgres).

## Formatting

Prettier formats the code (`.prettierrc.json`). Run `pnpm format` before you commit; CI fails a PR that `pnpm format:check` rejects. Don't reformat by hand or change the options in a feature PR.

## Code comments

Code carries its own meaning, and TS/JS has no comments (ADR-0011, enforced by `code-style/no-comments`). When something needs explaining, rename it, split it, restructure so the constraint can't be broken, or add a test that goes red when it is. Put any reason the code can't hold in the PR description or `docs/`. New migrations add no comments beyond Prisma's generated headers.
