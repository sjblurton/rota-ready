## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on sjblurton/rota-ready, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Prose others read

Write prose other people read through the `unslop` skill.

Before writing or changing a page people read, such as the README or a page in `docs/developing/`, read `docs/developing/writing-pages.md`. `pnpm check:docs` checks links and word limits.

## React

- The React Compiler is on (ADR-0004). Don't add `useMemo`, `useCallback` or `React.memo` by default. Only add one when the compiler isn't enough, and say why in the PR description.
- Follow the Rules of React: components and hooks are pure, so never mutate props, state or values used in render while rendering. `eslint-plugin-react-hooks` enforces this as errors; fix the code rather than disabling the rule.
- Before adding or changing a component, read `docs/building-ui.md`: compose shadcn components rather than wrapping them, and give product components a closed API.
- Before prototyping a screen or changing how one looks, read `docs/mockups/README.md`.
- Before writing or changing a hook, or a component that holds state, effects, handlers, queries or mutations, read `.claude/skills/writing-hooks/SKILL.md`: one concern per hook, composed by one exported hook.
- One component per `.tsx` file and hooks in `.ts` files. In `apps/web`, each item has its own folder inside a kind folder (`components/`, `hooks/`, `queries/`, `utils/`, `schemas/`), and the rest of that folder is private to its main file. An item only one other item uses lives inside that item's folder (ADR-0018). `src/shadcn/` is the shadcn CLI's: never edit it by hand.

## Database migrations

Read ADR-0006 before writing one. Every new migration runs in a transaction, so wrap what Prisma generates:

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
-- the statements Prisma generated
COMMIT;
```

`pnpm lint:migrations` checks the wrapper and lints new migrations with squawk. `pnpm test:migrations` runs `main`'s API tests against your migrations, to prove the running API still works with them. `pnpm db:check-migrations` fails when the migrations don't produce exactly `schema.prisma`. `schema.prisma` doesn't show `CHECK` constraints: they are only in the migrations, so search `apps/api/prisma/migrations` for the table's `CONSTRAINT`s before you say what a column allows. Write changes the running API can live with: add first, and remove in a later deploy. To drop a column, first remove it from `schema.prisma` with no migration and deploy that, because Prisma reads every declared column; drop it in a later PR. When a statement must break a rule on purpose, put `-- squawk-ignore <rule>` above that statement only, and link the earlier deployed PR in the PR description.

## AI features

When a change touches an AI feature's prompt, tools or replies, test it live through `pnpm dev:claude-log` (`docs/developing/draft-with-ai.md`), and read every call with `pnpm dev:claude-log read` before and after each prompt change: what Claude was sent, what it proposed, and its final reply. Live calls cost money, so ask the user before making them, and ask them to uncomment `ANTHROPIC_BASE_URL` in `.env`. Tests use the scripted model.

To see how fairly a draft shares the work, `pnpm dev:draft-fairness` drafts two Weeks for the seeded restaurant with an unfair history and prints the figures: `--runs <n>` for more than one draft of each, `--week ordinary` or `--week bank-holiday` for one Week, `--save <folder>` to keep the result, and `--scripted` for a free run that doesn't call Claude. It makes its own database and drops it afterwards. Put `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` before the command to log the calls with `pnpm dev:claude-log`. The figures before any fairness work are in `docs/draft-fairness/before/`.

## i18n

All UI text through `t()`; dates through the shared format helpers in `packages/shared`. API errors return `{ code }`, never an English message.

## Environment variables

Every new env var goes into `.env.example` with a comment: what it does, its default, and whether it is required. Comment it out when it is optional. `apps/api/src/env-example/__test__/env-example.test.ts` fails, naming the variable, when source reads one that `.env.example` doesn't list. It finds `process.env.NAME`, `process.env['NAME']`, `import.meta.env.NAME`, destructuring, `loadEnv(...).NAME` and names passed to `requiredEnv` or `wholeNumberAboveZero`; use one of those forms.

## Help pages

Before adding or changing a help page, or changing a screen one shows, read `docs/help-pages.md`. Its step text doesn't update itself, so it changes in the same PR as the screen.

## Testing

Every Vitest and Playwright test follows `.claude/skills/scenario-tests/SKILL.md`, including its *Rota Ready specifics* section (no fakes of our own system), and the file it names for your kind of test (for the API: real Postgres, a cross-venue 404 test for each venue route).

## Formatting

Prettier formats the code (`.prettierrc.json`). Run `pnpm format` before you commit; CI fails a PR that `pnpm format:check` rejects. Don't reformat by hand or change the options in a feature PR.

## Lint

Run `pnpm lint:changed` before any heavy test (a Playwright run, or Vitest on a whole package): it lints the files changed since `origin/main`, uncommitted and new ones included. CI lints everything, so leave the full `pnpm lint` to it. When the commit hook refuses a commit, fix what it reports; never pass `--no-verify`.

## Code comments

Code carries its own meaning. When something needs explaining, rename it, split it, restructure so the constraint can't be broken, or add a test that goes red when it is. Put any reason the code can't hold in the PR description or `docs/`. In app code a comment is a last resort that review challenges. `.mjs` scripts, shell scripts and YAML workflows have their own rules. Read `CODING_STANDARDS.md`, *Comments*, before writing a comment, or writing or changing a script. New migrations add no comments beyond Prisma's generated headers.

## Phone testing

When the Owner asks for a link to test a PR on their phone, read `docs/agents/phone-testing.md`: run `pnpm phone-test <pr>`, then send the link, the sign-in and numbered test steps. Never open the link unprotected, and stop it with `pnpm phone-test:stop <pr>` when the Owner is done.

## Coding standards

Read `CODING_STANDARDS.md` before you write or review code: the judgement calls reviewers check in every diff, such as how functions take arguments.
