import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const shadcnFolder = fileURLToPath(new URL('../src/shadcn/components/ui/', import.meta.url));
const samplesFolder = fileURLToPath(new URL('../e2e/component-pictures/samples/', import.meta.url));

function namesIn(folder: string) {
  return fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => file.replace(/\.tsx$/, ''));
}

function componentsWithoutSample(sampleNames: string[]) {
  return namesIn(shadcnFolder)
    .filter((name) => !sampleNames.includes(name))
    .map(
      (name) => `src/shadcn/components/ui/${name}.tsx has no picture: add e2e/component-pictures/samples/${name}.tsx`,
    );
}

describe('when every shadcn component is checked for a picture sample', () => {
  let missing: string[];

  beforeEach(() => {
    missing = componentsWithoutSample(namesIn(samplesFolder));
  });

  it('has a picture sample, or the failure names the component and the file to add', () => {
    expect(missing).toEqual([]);
  });
});
