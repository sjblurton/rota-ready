# Comments are a last resort that review challenges

This supersedes ADR-0011, which banned every comment in TypeScript and JavaScript with a local lint rule. Comments are now allowed, and the reviewer challenges each one against `CODING_STANDARDS.md` (*Comments*). The code-style lint rule `code-style/no-comments` is deleted.

Comments go stale, explain too much and let code that should be clearer stay as it is, so in app code they should still be very rare. A total ban was too strict for the few real cases: an explanation of a regular expression, a type suppression and a deprecation notice.

`.mjs` and shell scripts are the exception to "very rare": the Owner finds the `.mjs` files hard to follow, so a script says at the top what it does, when it runs and how to use it. YAML workflows carry almost none. `CODING_STANDARDS.md` (*Comments*) has both rules.

Lint still covers the type suppressions: `@typescript-eslint/ban-ts-comment` rejects `@ts-ignore`, and a `@ts-expect-error` without a reason. `noInlineConfig` stays on, so `eslint-disable` comments still don't work.

## Migrations

Applied migrations stay exactly as they are. Prisma checksums them, so editing one makes `prisma migrate dev` demand a reset of every developer's database. New migrations keep Prisma's generated headers (`-- AlterTable`) and `-- squawk-ignore <rule>`, and add no comments of their own. `pnpm lint:migrations` still enforces this. A reason behind a data change, such as a backfill, goes in the PR.

## Considered Options

- **Keep the ban** (ADR-0011): nothing to judge in review. Dropped, because it rejected the real cases along with the rest.
- **A lint rule that allows the listed kinds:** a rule can't tell whether a comment earns its place, and a regular expression explanation has no fixed form to match.

If comments creep back, a retro can bring lint back.
