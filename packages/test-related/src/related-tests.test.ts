import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findRelatedTests, type PackageRun } from './related-tests.ts';

const packageDirNames = ['apps/api', 'apps/web', 'packages/shared'];

const fixture: Record<string, string> = {
  'package.json': '{ "name": "fixture", "private": true }',
  'pnpm-lock.yaml': '',
  'README.md': '# Fixture',
  'packages/shared/package.json':
    '{ "name": "@fixture/shared", "type": "module", "exports": { ".": "./src/index.ts" } }',
  'packages/shared/src/index.ts': [
    "export * from './role.js';",
    "export * from './week.js';",
    "export * from './user.js';",
  ].join('\n'),
  'packages/shared/src/role.ts': "export const roleName = 'Bar';",
  'packages/shared/src/week.ts': 'export const firstDayOfWeek = 1;',
  'packages/shared/src/user.ts': 'export interface User { name: string }',
  'packages/shared/src/week.test.ts':
    "import { firstDayOfWeek } from './week.js';\nconsole.log(firstDayOfWeek);",
  'apps/api/package.json':
    '{ "name": "@fixture/api", "type": "module", "imports": { "#src/*": "./src/*", "#test/*": "./test/*" } }',
  'apps/api/src/app.ts': [
    "import { userRouter } from '#src/features/users/user-router.js';",
    "import { venueRouter } from '#src/features/venues/venue-router.js';",
    'export const app = [userRouter, venueRouter];',
  ].join('\n'),
  'apps/api/src/features/venues/venue-router.ts': [
    "import { roleRouter } from '#src/features/roles/role-router.js';",
    "import { requireVenueMember } from './require-venue-member.js';",
    "import { venueService } from './venue-service.js';",
    'export const venueRouter = [requireVenueMember, roleRouter, venueService];',
  ].join('\n'),
  'apps/api/src/features/venues/require-venue-member.ts': 'export const requireVenueMember = 1;',
  'apps/api/src/features/venues/venue-service.ts': [
    "import { firstDayOfWeek } from '@fixture/shared';",
    'export const venueService = firstDayOfWeek;',
  ].join('\n'),
  'apps/api/src/features/venues/venue.get.test.ts':
    "import { startTestApp } from '#test/test-app.js';\nstartTestApp();",
  'apps/api/src/features/roles/role-router.ts': [
    "import { roleService } from './role-service.js';",
    'export const roleRouter = roleService;',
  ].join('\n'),
  'apps/api/src/features/roles/role-service.ts': [
    "import { roleName } from '@fixture/shared';",
    'export const roleService = roleName;',
  ].join('\n'),
  'apps/api/src/features/roles/role.add.test.ts':
    "import { startTestApp } from '#test/test-app.js';\nstartTestApp();",
  'apps/api/src/features/users/user-router.ts': [
    "import { userService } from './user-service.js';",
    'export const userRouter = userService;',
  ].join('\n'),
  'apps/api/src/features/users/user-service.ts': [
    "import type { User } from '@fixture/shared';",
    'export const userService = (user: User) => user.name;',
  ].join('\n'),
  'apps/api/src/features/users/user.get.test.ts':
    "import { startTestApp } from '#test/test-app.js';\nstartTestApp();",
  'apps/api/test/test-app.ts':
    "import { app } from '#src/app.js';\nexport const startTestApp = () => app;",
  'apps/api/test/global-setup.ts': 'export default function setup() {}',
  'apps/web/package.json': '{ "name": "@fixture/web", "type": "module" }',
  'apps/web/src/features/rota/shift-layout.ts': [
    "import { firstDayOfWeek } from '@fixture/shared';",
    'export const columns = firstDayOfWeek;',
  ].join('\n'),
  'apps/web/src/features/rota/shift-layout.test.ts':
    "import { columns } from './shift-layout';\nconsole.log(columns);",
  'apps/web/src/lib/event-stream.ts': 'export const events = [];',
  'apps/web/src/lib/event-stream.test.ts':
    "import { events } from './event-stream';\nconsole.log(events);",
};

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.name === 'node_modules') return [];
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

let repoRoot: string;

function relatedTestsFor(changed: string[]): PackageRun[] {
  return findRelatedTests({
    repoRoot,
    packageDirs: packageDirNames.map((dir) => join(repoRoot, dir)),
    sourceFiles: filesUnder(repoRoot),
    changedFiles: changed.map((file) => join(repoRoot, file)),
  }).map((run) => ({ ...run, packageDir: run.packageDir.slice(repoRoot.length + 1) }));
}

beforeEach(() => {
  repoRoot = realpathSync(mkdtempSync(join(tmpdir(), 'test-related-')));
  for (const [path, content] of Object.entries(fixture)) {
    mkdirSync(dirname(join(repoRoot, path)), { recursive: true });
    writeFileSync(join(repoRoot, path), content);
  }
  for (const app of ['apps/api', 'apps/web']) {
    mkdirSync(join(repoRoot, app, 'node_modules/@fixture'), { recursive: true });
    symlinkSync(
      join(repoRoot, 'packages/shared'),
      join(repoRoot, app, 'node_modules/@fixture/shared'),
    );
  }
});

afterEach(() => {
  rmSync(repoRoot, { recursive: true, force: true });
});

describe('when one API service changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/api/src/features/roles/role-service.ts']);
  });
  it("runs only that feature's tests, not every test that reaches it through the app's routers", () => {
    expect(runs).toEqual([
      { packageDir: 'apps/api', testFiles: ['src/features/roles/role.add.test.ts'] },
    ]);
  });
});

describe('when a shared file changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['packages/shared/src/week.ts']);
  });
  it('runs the shared, API and web tests that import it through the package entry, and nothing else', () => {
    expect(runs).toEqual([
      { packageDir: 'apps/api', testFiles: ['src/features/venues/venue.get.test.ts'] },
      { packageDir: 'apps/web', testFiles: ['src/features/rota/shift-layout.test.ts'] },
      { packageDir: 'packages/shared', testFiles: ['src/week.test.ts'] },
    ]);
  });
});

describe("when only the shared package's entry file changes", () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['packages/shared/src/index.ts']);
  });
  it('runs the tests that import values through it', () => {
    expect(runs).toEqual([
      {
        packageDir: 'apps/api',
        testFiles: ['src/features/roles/role.add.test.ts', 'src/features/venues/venue.get.test.ts'],
      },
      { packageDir: 'apps/web', testFiles: ['src/features/rota/shift-layout.test.ts'] },
    ]);
  });
});

describe('when middleware that a router applies to the routers it mounts changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/api/src/features/venues/require-venue-member.ts']);
  });
  it("runs the tests of that router's feature and of every feature it mounts", () => {
    expect(runs).toEqual([
      {
        packageDir: 'apps/api',
        testFiles: ['src/features/roles/role.add.test.ts', 'src/features/venues/venue.get.test.ts'],
      },
    ]);
  });
});

describe('when a router that mounts other routers changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/api/src/features/venues/venue-router.ts']);
  });
  it("runs the tests of that router's feature and of every feature it mounts", () => {
    expect(runs).toEqual([
      {
        packageDir: 'apps/api',
        testFiles: ['src/features/roles/role.add.test.ts', 'src/features/venues/venue.get.test.ts'],
      },
    ]);
  });
});

describe('when a shared file that is only imported as a type changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['packages/shared/src/user.ts']);
  });
  it('runs no tests', () => {
    expect(runs).toEqual([]);
  });
});

describe('when a test file changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/web/src/lib/event-stream.test.ts']);
  });
  it('runs that test file', () => {
    expect(runs).toEqual([{ packageDir: 'apps/web', testFiles: ['src/lib/event-stream.test.ts'] }]);
  });
});

describe('when a module the test helpers import changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/api/src/app.ts']);
  });
  it('runs every test that uses the helpers', () => {
    expect(runs).toEqual([
      {
        packageDir: 'apps/api',
        testFiles: [
          'src/features/roles/role.add.test.ts',
          'src/features/users/user.get.test.ts',
          'src/features/venues/venue.get.test.ts',
        ],
      },
    ]);
  });
});

describe('when a test setup file that no test imports changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['apps/api/test/global-setup.ts']);
  });
  it("runs that package's whole suite", () => {
    expect(runs).toEqual([{ packageDir: 'apps/api', testFiles: 'all' }]);
  });
});

describe('when the lockfile changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['pnpm-lock.yaml']);
  });
  it("runs every package's whole suite", () => {
    expect(runs).toEqual(packageDirNames.map((packageDir) => ({ packageDir, testFiles: 'all' })));
  });
});

describe('when only a file no code imports changes', () => {
  let runs: PackageRun[];
  beforeEach(() => {
    runs = relatedTestsFor(['README.md']);
  });
  it('runs no tests', () => {
    expect(runs).toEqual([]);
  });
});
