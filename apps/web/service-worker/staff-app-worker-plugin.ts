import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { transformWithOxc, type Plugin, type Rolldown } from 'vite';

const STAFF_ROUTE_FILE = /\/routes\/(s\.\$token|my-shifts\.\$staffMemberId|privacy)\.tsx/;
const LATIN_FONT = /-latin(-ext)?-[^/]*\.woff2$/;

async function scriptOf(file: string) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const { code } = await transformWithOxc(source, file);
  return code;
}

function chunkFiles(chunk: Rolldown.OutputChunk) {
  return [chunk.fileName, ...(chunk.viteMetadata?.importedCss ?? [])];
}

function withStaticImports(chunks: Rolldown.OutputChunk[], seeds: Rolldown.OutputChunk[]) {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const found = new Set<string>();
  function add(fileName: string) {
    if (found.has(fileName)) {
      return;
    }
    found.add(fileName);
    const imports = byName.get(fileName)?.imports ?? [];
    for (const imported of imports) {
      add(imported);
    }
  }
  for (const seed of seeds) {
    add(seed.fileName);
  }
  return chunks.filter((chunk) => found.has(chunk.fileName));
}

function chunksOf(bundle: Rolldown.OutputBundle) {
  return Object.values(bundle).filter((output) => output.type === 'chunk');
}

function asPaths(fileNames: string[]) {
  return fileNames.map((fileName) => `/${fileName}`).toSorted();
}

function filesThatStartStaffPages(bundle: Rolldown.OutputBundle) {
  const chunks = chunksOf(bundle);
  const seeds = chunks.filter((chunk) => chunk.isEntry || STAFF_ROUTE_FILE.test(chunk.facadeModuleId ?? ''));
  return asPaths([...new Set(withStaticImports(chunks, seeds).flatMap(chunkFiles))]);
}

function staffPageFiles(bundle: Rolldown.OutputBundle) {
  const fonts = Object.keys(bundle).filter((fileName) => LATIN_FONT.test(fileName));
  return [...filesThatStartStaffPages(bundle), ...asPaths(fonts)];
}

async function workerScript(bundle: Rolldown.OutputBundle) {
  const entry = chunksOf(bundle).find((chunk) => chunk.isEntry);
  const files = staffPageFiles(bundle);
  const script = await scriptOf('./staff-app-worker.ts');
  const version = createHash('sha256').update(JSON.stringify(files)).update(script).digest('hex').slice(0, 12);
  const constants = { VERSION: version, ENTRY: `/${entry?.fileName ?? ''}`, FILES: files };
  const lines = Object.entries(constants).map(([name, value]) => `const ${name} = ${JSON.stringify(value)};`);
  return ['const worker = self;', ...lines, script].join('\n');
}

export function staffAppWorker({ isRemoved }: { isRemoved: boolean }): Plugin {
  return {
    name: 'staff-app-worker',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        if (isRemoved || !bundle) {
          return [];
        }
        const attributes = { type: 'application/json', id: 'staff-app-files' };
        const children = JSON.stringify(filesThatStartStaffPages(bundle));
        return [{ tag: 'script', attrs: attributes, children, injectTo: 'body' }];
      },
    },
    async writeBundle({ dir: directory = 'dist' }, bundle) {
      const script = isRemoved
        ? `const removal = self;\n${await scriptOf('./remove-staff-app-worker.ts')}`
        : await workerScript(bundle);
      writeFileSync(path.join(directory, 'sw.js'), script);
    },
  };
}
