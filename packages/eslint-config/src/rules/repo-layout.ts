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
