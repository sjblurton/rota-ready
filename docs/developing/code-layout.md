# Where the code lives

This page is for developers finding their way round the repo. It lists what Rota Ready is built with and what each folder holds.

## What it's built with

| Part | Choice |
| --- | --- |
| Web app | Vite, React 19 with React Compiler, TanStack Router and Query, Tailwind, shadcn/ui |
| API, the server behind the app | Express 5, with Zod schemas, which check data, shared with the web app |
| Database | Prisma 7 on Supabase Postgres. On your computer, Supabase runs locally |
| Sign-in | Supabase Auth with email and password. The API checks each sign-in token |
| Email | nodemailer: a local inbox in development and browser tests, Resend in production |
| Tests | Vitest and Playwright |
| Tooling | pnpm workspaces, strict TypeScript, ESLint, Prettier, mise (which installs Node 26), GitHub Actions |

A decision record, [ADR-0004](../adr/0004-stack.md), says why.

## Folders

```
apps/
  api/                 Express API, built by createApp()
    src/routes/        What the API serves: a folder per area, then a private folder per endpoint
    src/modules/       Domain code that routes share
    src/contracts/     Each endpoint's mounting, access checks and API docs
    src/lib/           Database client, clock, HTTP errors, sign-in checks
    src/dev-seed/      The made-up pub for development
    src/ready-made-venue/  Builds a whole Venue with its history
    src/dev-tools/     Code behind the developer commands
    prisma/            schema.prisma and the migrations
    scripts/           Command-line scripts
    __test__/          Test app, test data and test databases that API tests share
  web/                 Vite and React single-page app
    src/features/      A folder per area, grouped into components/, queries/ and so on
    src/components/    Parts of the screen that any area can use
    src/lib/           The API client and other plumbing
    src/routes/        The app's pages and their addresses
    src/i18n/          The text on the screens
    src/shadcn/        shadcn/ui components, written by the shadcn tool only
    e2e/               Browser tests, key screens and README pictures
    __test__/          Tests that read the whole app
    public/            The logo and icons
packages/
  eslint-config/       Lint rules, including the repo's own
  shared/              Schemas and domain logic both apps use, grouped by subject
  tsconfig/            TypeScript settings
  vitest-config/       Test settings
supabase/              Local Supabase settings and email templates
.github/               CI workflows and their scripts
.claude/               Instructions and hooks for AI agents
docs/
  adr/                 Decisions
  agents/              Rules for AI agents
  building-ui.md       How to build parts of a screen
  building-ui/         Its pages on parts, dialogs and more
  developing/          Pages for developers
  draft-fairness/      Saved results of how fairly Draft with AI shared the work
  help-pages.md        Rules for the app's help pages
  images/              README, landing page and shared link pictures
  mockups/             Designs for screens
  research/            Research behind decisions
GLOSSARY.md            The words the code uses, such as Venue, Rota and Shift
CODING_STANDARDS.md    What a reviewer checks in every change
```

[The decisions](decisions.md) say why the folders are arranged like this.
