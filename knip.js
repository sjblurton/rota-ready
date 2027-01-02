const typesOurStandInsImplement = {
  'apps/api/src/lib/answer-model.ts': ['types'],
  'apps/api/src/lib/bank-holiday-source.ts': ['types'],
  'apps/api/src/lib/email-sender.ts': ['types'],
};

const waitingForPullRequest1593 = {
  'apps/api/src/contracts/endpoint.ts': ['exports', 'types'],
  'apps/api/src/routes/rota/draft/service-utils/draft-prompt.ts': ['exports', 'types'],
  'apps/web/src/features/rota/queries/rota-queries/rota-queries.ts': ['exports'],
};

const waitingForTheDemoIssue1315 = {
  'apps/api/src/ready-made-venue/build-ready-made-venue.ts': ['files'],
};

export default {
  ignore: ['**/src/shadcn/**'],
  ignoreDependencies: ['squawk-cli'],
  ignoreIssues: {
    ...typesOurStandInsImplement,
    ...waitingForPullRequest1593,
    ...waitingForTheDemoIssue1315,
  },
  workspaces: {
    '.': { entry: ['.github/scripts/*.{mjs,ts}!', '.claude/hooks/*.mjs!', '.claude/skills/*/*.mjs!'] },
    'apps/api': {
      entry: [
        'scripts/*.ts!',
        'src/dev-seed/run-dev-seed.ts!',
        'src/dev-seed/tickets/*.ts!',
        'src/lib/fixed-sets-match.ts',
      ],
      project: ['**/*.{ts,js,mjs,prisma}!', '!__test__/**!'],
    },
    'apps/web': {
      entry: [
        'e2e/global-teardown.ts',
        'e2e/browser-review/app-tools.ts',
        'e2e/browser-review/browser-review.review.ts',
        'playwright.browser-review.config.ts',
        'e2e/component-pictures/main.tsx',
        'e2e/component-pictures/samples/*.tsx',
      ],
      project: ['**/*.{ts,tsx,js,mjs,css}!', '!e2e/**!'],
    },
  },
};
