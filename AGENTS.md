## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on sjblurton/rota-ready. Before you read or write an issue, a comment or the project board, read `docs/agents/issue-tracker.md`.

### Triage labels

Before you label a ticket or send one to the backlog, read `docs/agents/triage-labels.md`.

### Domain docs

Before exploring the code, naming a domain concept or writing an ADR, read `docs/agents/domain.md`.

### Prose others read

Write prose other people read through the `unslop` skill. Before writing or changing a page people read, such as the README or a page in `docs/developing/`, read `docs/developing/writing-pages.md`.

## React

- The React Compiler is on (ADR-0004). Don't add `useMemo`, `useCallback` or `React.memo` by default. Only add one when the compiler isn't enough, and say why in the PR description.
- Follow the Rules of React: never mutate props, state or values used in render. Lint misses some, such as `.push()` on a prop.
- Before adding or changing a component, read `docs/building-ui.md` and each page its table lists for your change.
- Before prototyping a screen or changing how one looks, read `docs/mockups/README.md`.
- Before writing or changing a hook, or a component that holds state, effects, handlers, queries or mutations, read `.claude/skills/writing-hooks/SKILL.md`: one concern per hook, composed by one exported hook.
- One component per `.tsx` file and hooks in `.ts` files. In `apps/web`, each item has its own folder inside a kind folder (`components/`, `hooks/`, `queries/`, `utils/`, `schemas/`), and the rest of that folder is private to its main file. An item only one other item uses lives inside that item's folder (ADR-0018). `src/shadcn/` is the shadcn CLI's: never edit it by hand.

## Database migrations

Read ADR-0006 before writing one. Wrap what Prisma generates in `BEGIN;`, `SET LOCAL lock_timeout = '5s';` and `COMMIT;`, and add no comments beyond Prisma's generated headers. `schema.prisma` doesn't show `CHECK` constraints, so search `apps/api/prisma/migrations` for a table's `CONSTRAINT`s before you say what a column allows.

Write changes the running API can live with: add first, and remove in a later deploy. To drop a column, first remove it from `schema.prisma` with no migration and deploy that, because Prisma reads every declared column; drop it in a later PR. When a statement must break a lint rule on purpose, put `-- squawk-ignore <rule>` above that statement only, and link the earlier deployed PR in the PR description.

## AI features

When a change touches an AI feature's prompt, tools or replies, test it live through `pnpm dev:claude-log` (`docs/developing/draft-with-ai.md`), and read every call with `pnpm dev:claude-log read` before and after each prompt change: what Claude was sent, what it proposed, and its final reply. Live calls cost money, so ask the user before making them, and ask them to uncomment `ANTHROPIC_BASE_URL` in `.env`. Tests use the scripted model.

`pnpm dev:draft-fairness` measures how fairly a draft shares the work. It calls Claude unless you add `--scripted`; `apps/api/scripts/draft-fairness.ts` lists its other flags at the top. Put `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` before the command to log the calls with `pnpm dev:claude-log`. The figures before any fairness work are in `docs/draft-fairness/before/`.

## i18n

All UI text through `t()`; dates through the shared format helpers in `packages/shared`. API errors return `{ code }`, never an English message.

## Environment variables

Every new env var goes into `.env.example` with a comment: what it does, its default, and whether it is required. Comment it out when it is optional. A test catches an unlisted one only in `apps/` and `packages/`, read as `process.env.NAME`, `process.env['NAME']` or `import.meta.env.NAME`, destructured from `process.env` or `import.meta.env`, or read through `loadEnv(...).NAME`, `requiredEnv('NAME')` or `wholeNumberAboveZero('NAME')`, so use one of those.

## Help pages

Before adding or changing a help page, or changing a screen one shows, read `docs/help-pages.md`. Its step text doesn't update itself, so it changes in the same PR as the screen.

## Testing

Every Vitest and Playwright test follows `.claude/skills/scenario-tests/SKILL.md` and the file it names for your kind of test.

## Formatting

Run `pnpm format` before you commit. Don't change Prettier's options in a feature PR.

## Lint

Run `pnpm lint:changed` before any heavy test (a Playwright run, or Vitest on a whole package). Leave the full `pnpm lint` to CI. When the commit hook refuses a commit, fix what it reports; never pass `--no-verify`.

## Code comments

Write no comment where a name, a smaller function, the structure or a test can say it. A reason the code can't hold goes in the PR description or `docs/`. Before writing a comment, or writing or changing a script, read `CODING_STANDARDS.md`, *Comments*.

## Phone testing

When the Owner asks for a link to test a PR on their phone, read `docs/agents/phone-testing.md`: run `pnpm phone-test <pr>`, then send the link, the sign-in and numbered test steps. Never open the link unprotected, and stop it with `pnpm phone-test:stop <pr>` when the Owner is done.

## Coding standards

Read `CODING_STANDARDS.md` before you write or review code.
