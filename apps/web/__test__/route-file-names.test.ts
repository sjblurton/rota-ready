import { readdirSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const routesFolder = path.resolve(import.meta.dirname, '../src/routes');
const namesThatSayNothing = new Set(['index.tsx', 'route.tsx']);

describe('route file names', () => {
  let files: string[];

  beforeEach(() => {
    files = readdirSync(routesFolder, { recursive: true, encoding: 'utf8' });
  });

  it('say which page the file is, such as rota.index.tsx, except for the home page', () => {
    expect(files.filter((file) => namesThatSayNothing.has(path.basename(file)))).toEqual(['index.tsx']);
  });
});
