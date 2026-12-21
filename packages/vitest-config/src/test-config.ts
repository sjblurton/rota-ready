import { configDefaults, type ViteUserConfig } from 'vitest/config';

type TestConfig = NonNullable<ViteUserConfig['test']>;

interface CoveredFiles {
  include: string[];
  exclude: string[];
}

type Extras = Omit<TestConfig, 'reporters' | 'outputFile' | 'coverage'>;

export function testConfig(coveredFiles: CoveredFiles, extras: Extras = {}): TestConfig {
  return {
    ...extras,
    reporters: [...configDefaults.reporters, 'json'],
    outputFile: { json: 'test-report.json' },
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'json'],
      ...coveredFiles,
    },
  };
}
