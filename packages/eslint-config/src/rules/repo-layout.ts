import path from 'node:path';

interface WebItemScope {
  root: string;
  hasKindFolders?: boolean;
}

interface WebPlacement {
  feature?: string | undefined;
  kindFolder?: string | undefined;
  itemFolders: string[];
}

export function repositoryLayout(root: string) {
  const webSource = path.join(root, 'apps/web/src');
  const apiSource = path.join(root, 'apps/api/src');
  const webItemScopes: WebItemScope[] = [
    { root: path.join(webSource, 'features'), hasKindFolders: true },
    { root: path.join(webSource, 'components') },
    { root: path.join(webSource, 'lib') },
  ];
  return {
    webSrc: webSource,
    apiSrc: apiSource,
    apiRoutes: path.join(apiSource, 'routes'),
    sharedSrc: path.join(root, 'packages/shared/src'),
    apiDevSeed: path.join(apiSource, 'dev-seed'),
    apiReadyMadeVenue: path.join(apiSource, 'ready-made-venue'),
    webItemScopes,
  };
}

export type RepositoryLayout = ReturnType<typeof repositoryLayout>;

type FoldersBetweenArguments = { root: string; file: string };

export function foldersBetween({ root, file }: FoldersBetweenArguments) {
  const folders = path.relative(root, file).split(path.sep).slice(0, -1);
  return folders.map((_folder, index) => path.join(root, ...folders.slice(0, index + 1)));
}

export const moduleName = (file: string) => path.basename(file).replace(/\.tsx?$/, '');

export function webPlacement(layout: RepositoryLayout, file: string): WebPlacement | null {
  const scope = layout.webItemScopes.find(({ root }) => file.startsWith(root + path.sep));
  if (!scope) {
    return null;
  }
  const folders = foldersBetween({ root: scope.root, file });
  const [feature, kindFolder, ...itemFolders] = folders;
  if (!scope.hasKindFolders) {
    return { itemFolders: folders };
  }
  return { feature, kindFolder, itemFolders };
}

type IsMainFileOfArguments = { file: string; folder: string };

export function isMainFileOf({ file, folder }: IsMainFileOfArguments) {
  return path.dirname(file) === folder && moduleName(file) === path.basename(folder);
}

const apiLayers = ['controller', 'service', 'data'] as const;
export type ApiLayer = (typeof apiLayers)[number];

export const endpointMainFileKinds = ['contract', 'controller', 'service', 'data'] as const;

export const utilitiesFolderNames = apiLayers.map((layer) => `${layer}-utils`);

export const TEST_FOLDER = '__test__';

interface EndpointPlacement {
  area: string;
  endpoint: string;
  inside: string[];
}

type EndpointPlacementArguments = { apiRoutes: string; file: string };

export function endpointPlacement({ apiRoutes, file }: EndpointPlacementArguments): EndpointPlacement | null {
  if (!file.startsWith(apiRoutes + path.sep)) {
    return null;
  }
  const [area, endpoint, ...inside] = foldersBetween({ root: apiRoutes, file }).map((folder) => path.basename(folder));
  if (!area || !endpoint || endpoint === TEST_FOLDER) {
    return null;
  }
  return { area, endpoint, inside };
}

export function layerOfUtilitiesFolder(inside: string[]): ApiLayer | null {
  return apiLayers.find((layer) => inside[0] === `${layer}-utils`) ?? null;
}

export function layerOfFile({ apiRoutes, file }: EndpointPlacementArguments): ApiLayer | null {
  const placement = endpointPlacement({ apiRoutes, file });
  const utilitiesLayer = placement ? layerOfUtilitiesFolder(placement.inside) : null;
  if (utilitiesLayer) {
    return utilitiesLayer;
  }
  return apiLayers.find((layer) => file.endsWith(`-${layer}.ts`)) ?? null;
}

type ResolveApiImportArguments = { apiSrc: string; importer: string; source: string };

export function resolveApiImport({ apiSrc, importer, source }: ResolveApiImportArguments) {
  if (source.startsWith('./') || source.startsWith('../')) {
    return path.resolve(path.dirname(importer), source);
  }
  if (source.startsWith('#src/')) {
    return path.join(apiSrc, source.slice('#src/'.length));
  }
  return null;
}

export const TEST_SUFFIX = '.test.ts';

export function testSubject(file: string) {
  return path.basename(file).split('.', 1)[0] ?? '';
}
