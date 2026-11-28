import { readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import ts from 'typescript';

export interface RelatedTestsInput {
  repoRoot: string;
  packageDirs: string[];
  sourceFiles: string[];
  changedFiles: string[];
}

export type PackageRun = { packageDir: string; testFiles: 'all' | string[] };

const testFilePattern = /\.(test|spec)\.[cm]?[jt]sx?$/;
const routerFilePattern = /-router\.[cm]?[jt]sx?$/;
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

function createResolver(repoRoot: string, packageDirs: string[]) {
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

function createExportSources(
  resolve: (specifier: string, fromFile: string) => string | undefined,
): ExportSources {
  const cache = new Map<string, Set<string>>();

  const definers = (file: string, name: string, visiting: Set<string>): Set<string> => {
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
            ? definers(target, (element.propertyName ?? element.name).text, visiting)
            : new Set<string>();
          if (reExported.size === 0) found.add(target ?? file);
          reExported.forEach((source) => found.add(source));
        }
      }
    }
    if (found.size === 0 && name !== 'default') {
      starTargets.forEach((target) =>
        definers(target, name, visiting).forEach((source) => found.add(source)),
      );
    }
    cache.set(key, found);
    return found;
  };

  return (file, name) => {
    const found = definers(file, name, new Set());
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
  resolve: (specifier: string, fromFile: string) => string | undefined,
  exportSources: ExportSources,
): Set<string> {
  const imported = new Set<string>();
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

    if (isImport) {
      const clause = statement.importClause;
      if (!clause) {
        addWholeModule(target);
        continue;
      }
      if (clause.isTypeOnly) continue;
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

    if (statement.isTypeOnly) continue;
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
  return imported;
}

function importersOf(input: RelatedTestsInput): Map<string, Set<string>> {
  const resolve = createResolver(input.repoRoot, input.packageDirs);
  const exportSources = createExportSources(resolve);
  const importers = new Map<string, Set<string>>();
  for (const file of input.sourceFiles.filter(
    (source) => codeFilePattern.test(source) && !source.endsWith('.d.ts'),
  )) {
    for (const target of importedFiles(file, resolve, exportSources)) {
      if (target === file) continue;
      const set = importers.get(target) ?? new Set<string>();
      set.add(file);
      importers.set(target, set);
    }
  }
  return importers;
}

function affectedBy(changedFiles: string[], importers: Map<string, Set<string>>): Set<string> {
  const affected = new Set(changedFiles);
  const queue = [...changedFiles];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (routerFilePattern.test(file)) continue;
    for (const importer of importers.get(file) ?? []) {
      if (affected.has(importer)) continue;
      affected.add(importer);
      queue.push(importer);
    }
  }
  return affected;
}

function packageWideChange(
  packageDir: string,
  changedFiles: string[],
  importers: Map<string, Set<string>>,
): boolean {
  return changedFiles.some((file) => {
    if (!file.startsWith(packageDir + sep)) return false;
    const path = relative(packageDir, file).split(sep).join('/');
    const isUnimportedTestSupport =
      path.startsWith('test/') && !testFilePattern.test(path) && !importers.has(file);
    return isUnimportedTestSupport || packageWideTriggers.some((trigger) => trigger.test(path));
  });
}

export function findRelatedTests(input: RelatedTestsInput): PackageRun[] {
  const changedFiles = input.changedFiles;
  const repoWide = changedFiles.some((file) =>
    repoWideTriggers.includes(relative(input.repoRoot, file)),
  );
  const importers = importersOf(input);
  const affected = affectedBy(changedFiles, importers);
  const testFiles = input.sourceFiles.filter((file) => testFilePattern.test(file));
  const affectedRouterDirs = [...affected]
    .filter((file) => routerFilePattern.test(file))
    .map(dirname);
  const isRelated = (test: string) =>
    affected.has(test) || affectedRouterDirs.some((dir) => test.startsWith(dir + sep));

  return input.packageDirs.flatMap((packageDir): PackageRun[] => {
    if (repoWide || packageWideChange(packageDir, changedFiles, importers))
      return [{ packageDir, testFiles: 'all' }];
    const related = testFiles.filter(
      (test) => test.startsWith(packageDir + sep) && isRelated(test),
    );
    return related.length
      ? [{ packageDir, testFiles: related.map((test) => relative(packageDir, test)).sort() }]
      : [];
  });
}
