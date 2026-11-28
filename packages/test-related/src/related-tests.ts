import { readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import ts from 'typescript';

interface RelatedTestsInput {
  repoRoot: string;
  packageDirs: string[];
  sourceFiles: string[];
  changedFiles: string[];
}

export type PackageRun = { packageDir: string; testFiles: 'all' | string[] };

const testFilePattern = /\.(test|spec)\.[cm]?[jt]sx?$/;
const routerFilePattern = /-router\.[cm]?[jt]sx?$/;
const handlerLayerPattern = /-(router|controller|service|data)\.[cm]?[jt]sx?$/;
const codeFilePattern = /\.[cm]?[jt]sx?$/;
const repoWideTriggers = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.base.json',
];
const packageWideTriggers = [
  /^package\.json$/,
  /^(vite|vitest)\.config\.[cm]?[jt]s$/,
  /^tsconfig[^/]*\.json$/,
  /^prisma\//,
];

type ExportSources = (file: string, name: string) => Set<string>;
type Resolve = (specifier: string, fromFile: string) => string | undefined;

interface ImportGraph {
  importers: Map<string, Set<string>>;
  moduleImporters: Map<string, Set<string>>;
  imports: Map<string, Set<string>>;
}

function compilerOptionsFor(packageDir: string): ts.CompilerOptions {
  const configFile = join(packageDir, 'tsconfig.json');
  if (!ts.sys.fileExists(configFile)) {
    return {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      resolveJsonModule: true,
    };
  }
  const parsed = ts.getParsedCommandLineOfConfigFile(
    configFile,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => undefined,
    },
  );
  return parsed?.options ?? {};
}

const parsedFiles = new Map<string, ts.SourceFile>();

function parse(file: string): ts.SourceFile {
  const cached = parsedFiles.get(file);
  if (cached) return cached;
  const sourceFile = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    false,
  );
  parsedFiles.set(file, sourceFile);
  return sourceFile;
}

function createResolver(repoRoot: string, packageDirs: string[]): Resolve {
  const optionsByPackage = new Map(packageDirs.map((dir) => [dir, compilerOptionsFor(dir)]));
  const packageOf = (file: string) =>
    packageDirs.find((dir) => file.startsWith(dir + sep)) ?? repoRoot;

  return (specifier: string, fromFile: string): string | undefined => {
    const options = optionsByPackage.get(packageOf(fromFile)) ?? {};
    const resolved = ts.resolveModuleName(specifier, fromFile, options, ts.sys).resolvedModule;
    if (!resolved) return undefined;
    const file = resolved.resolvedFileName;
    const insideRepo = !relative(repoRoot, file).startsWith('..');
    const isLibrary = file.includes(`${sep}node_modules${sep}`) || file.endsWith('.d.ts');
    return insideRepo && !isLibrary ? file : undefined;
  };
}

function createExportSources(resolve: Resolve): ExportSources {
  const cache = new Map<string, Set<string>>();

  const definingFiles = (file: string, name: string, visiting: Set<string>): Set<string> => {
    const key = `${file}\0${name}`;
    const cached = cache.get(key);
    if (cached) return cached;
    if (visiting.has(key) || !codeFilePattern.test(file)) return new Set();
    visiting.add(key);

    const found = new Set<string>();
    const starTargets: string[] = [];
    for (const statement of parse(file).statements) {
      if (!ts.isExportDeclaration(statement)) {
        if (declaresExport(statement, name)) found.add(file);
        continue;
      }
      const target =
        statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
          ? resolve(statement.moduleSpecifier.text, file)
          : undefined;
      const clause = statement.exportClause;
      if (!clause) {
        if (target) starTargets.push(target);
      } else if (ts.isNamespaceExport(clause)) {
        if (clause.name.text === name) found.add(target ?? file);
      } else {
        for (const element of clause.elements.filter((exported) => exported.name.text === name)) {
          const reExported = target
            ? definingFiles(target, (element.propertyName ?? element.name).text, visiting)
            : new Set<string>();
          if (reExported.size === 0) found.add(target ?? file);
          reExported.forEach((source) => found.add(source));
        }
      }
    }
    if (found.size === 0 && name !== 'default') {
      starTargets.forEach((target) =>
        definingFiles(target, name, visiting).forEach((source) => found.add(source)),
      );
    }
    cache.set(key, found);
    return found;
  };

  return (file, name) => {
    const found = definingFiles(file, name, new Set());
    return found.size ? found : new Set([file]);
  };
}

function declaresExport(statement: ts.Statement, name: string): boolean {
  if (ts.isExportAssignment(statement)) return name === 'default';
  const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
  if (!modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) return false;
  if (modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword))
    return name === 'default';
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.some(
      (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name,
    );
  }
  const declarationName = (statement as ts.DeclarationStatement).name;
  return !!declarationName && ts.isIdentifier(declarationName) && declarationName.text === name;
}

function importedFiles(
  file: string,
  resolve: Resolve,
  exportSources: ExportSources,
): { imported: Set<string>; modules: Set<string> } {
  const imported = new Set<string>();
  const modules = new Set<string>();
  const addWholeModule = (target: string) => imported.add(target);
  const addNames = (target: string, names: string[]) =>
    names.forEach((name) => exportSources(target, name).forEach((source) => imported.add(source)));

  for (const statement of parse(file).statements) {
    const isImport = ts.isImportDeclaration(statement);
    const isReExport = ts.isExportDeclaration(statement);
    if (!isImport && !isReExport) continue;
    if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const target = resolve(statement.moduleSpecifier.text, file);
    if (!target) continue;
    const typeOnly = isImport ? !!statement.importClause?.isTypeOnly : statement.isTypeOnly;
    if (typeOnly) continue;
    modules.add(target);

    if (isImport) {
      const clause = statement.importClause;
      if (!clause) {
        addWholeModule(target);
        continue;
      }
      const names = clause.name ? ['default'] : [];
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) {
        addWholeModule(target);
        continue;
      }
      if (bindings) {
        bindings.elements
          .filter((element) => !element.isTypeOnly)
          .forEach((element) => names.push((element.propertyName ?? element.name).text));
      }
      addNames(target, names);
      continue;
    }

    const clause = statement.exportClause;
    if (!clause || ts.isNamespaceExport(clause)) {
      addWholeModule(target);
      continue;
    }
    addNames(
      target,
      clause.elements
        .filter((element) => !element.isTypeOnly)
        .map((element) => (element.propertyName ?? element.name).text),
    );
  }
  return { imported, modules };
}

function addEdge(edges: Map<string, Set<string>>, from: string, to: string) {
  const targets = edges.get(from) ?? new Set<string>();
  targets.add(to);
  edges.set(from, targets);
}

function buildImportGraph(input: RelatedTestsInput): ImportGraph {
  const resolve = createResolver(input.repoRoot, input.packageDirs);
  const exportSources = createExportSources(resolve);
  const graph: ImportGraph = {
    importers: new Map(),
    moduleImporters: new Map(),
    imports: new Map(),
  };
  for (const file of input.sourceFiles.filter(
    (source) => codeFilePattern.test(source) && !source.endsWith('.d.ts'),
  )) {
    const { imported, modules } = importedFiles(file, resolve, exportSources);
    for (const target of imported) {
      if (target === file) continue;
      addEdge(graph.importers, target, file);
      addEdge(graph.imports, file, target);
    }
    modules.forEach((module) => addEdge(graph.moduleImporters, module, file));
  }
  return graph;
}

function affectedBy(changedFiles: string[], graph: ImportGraph): Set<string> {
  const affected = new Set(changedFiles);
  const queue = [...changedFiles];
  const markAffected = (file: string) => {
    if (affected.has(file)) return;
    affected.add(file);
    queue.push(file);
  };
  changedFiles
    .filter((file) => !routerFilePattern.test(file))
    .forEach((file) => graph.moduleImporters.get(file)?.forEach(markAffected));
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (routerFilePattern.test(file)) continue;
    graph.importers.get(file)?.forEach(markAffected);
  }
  return affected;
}

function appliesAffectedMiddleware(router: string, affected: Set<string>, graph: ImportGraph) {
  return [...(graph.imports.get(router) ?? [])].some(
    (imported) => affected.has(imported) && !handlerLayerPattern.test(imported),
  );
}

function withMountedRouters(
  routers: string[],
  changedFiles: string[],
  affected: Set<string>,
  graph: ImportGraph,
): Set<string> {
  const wrapping = routers.filter(
    (router) => changedFiles.includes(router) || appliesAffectedMiddleware(router, affected, graph),
  );
  const wrapped = new Set(wrapping);
  for (let router = wrapping.shift(); router !== undefined; router = wrapping.shift()) {
    for (const mounted of graph.imports.get(router) ?? []) {
      if (!routerFilePattern.test(mounted) || wrapped.has(mounted)) continue;
      wrapped.add(mounted);
      wrapping.push(mounted);
    }
  }
  return new Set([...routers, ...wrapped]);
}

function packageWideChange(
  packageDir: string,
  changedFiles: string[],
  graph: ImportGraph,
): boolean {
  return changedFiles.some((file) => {
    if (!file.startsWith(packageDir + sep)) return false;
    const path = relative(packageDir, file).split(sep).join('/');
    const isUnimportedTestSupport =
      path.startsWith('test/') && !testFilePattern.test(path) && !graph.importers.has(file);
    return isUnimportedTestSupport || packageWideTriggers.some((trigger) => trigger.test(path));
  });
}

export function findRelatedTests(input: RelatedTestsInput): PackageRun[] {
  const changedFiles = input.changedFiles;
  const repoWide = changedFiles.some((file) =>
    repoWideTriggers.includes(relative(input.repoRoot, file)),
  );
  const graph = buildImportGraph(input);
  const affected = affectedBy(changedFiles, graph);
  const testFiles = input.sourceFiles.filter((file) => testFilePattern.test(file));
  const affectedRouters = [...affected].filter((file) => routerFilePattern.test(file));
  const affectedRouterDirs = [
    ...withMountedRouters(affectedRouters, changedFiles, affected, graph),
  ].map(dirname);
  const isRelated = (test: string) =>
    affected.has(test) || affectedRouterDirs.some((dir) => test.startsWith(dir + sep));

  return input.packageDirs.flatMap((packageDir): PackageRun[] => {
    if (repoWide || packageWideChange(packageDir, changedFiles, graph))
      return [{ packageDir, testFiles: 'all' }];
    const related = testFiles.filter(
      (test) => test.startsWith(packageDir + sep) && isRelated(test),
    );
    return related.length
      ? [{ packageDir, testFiles: related.map((test) => relative(packageDir, test)).sort() }]
      : [];
  });
}
