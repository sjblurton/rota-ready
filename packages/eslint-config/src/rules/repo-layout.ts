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

export function repoLayout(root: string) {
  const webSrc = path.join(root, 'apps/web/src');
  const apiSrc = path.join(root, 'apps/api/src');
  const webItemScopes: WebItemScope[] = [
    { root: path.join(webSrc, 'features'), hasKindFolders: true },
    { root: path.join(webSrc, 'components') },
    { root: path.join(webSrc, 'lib') },
  ];
  return {
    webSrc,
    apiSrc,
    apiRoutes: path.join(apiSrc, 'routes'),
    apiDevSeed: path.join(apiSrc, 'dev-seed'),
    apiReadyMadeVenue: path.join(apiSrc, 'ready-made-venue'),
    webItemScopes,
  };
}

export type RepoLayout = ReturnType<typeof repoLayout>;

type FoldersBetweenArgs = { root: string; file: string };

export function foldersBetween({ root, file }: FoldersBetweenArgs) {
  const folders = path.relative(root, file).split(path.sep).slice(0, -1);
  return folders.map((_folder, index) => path.join(root, ...folders.slice(0, index + 1)));
}

export const moduleName = (file: string) => path.basename(file).replace(/\.tsx?$/, '');

export function webPlacement(layout: RepoLayout, file: string): WebPlacement | null {
  const scope = layout.webItemScopes.find(({ root }) => file.startsWith(root + path.sep));
  if (!scope) return null;
  const folders = foldersBetween({ root: scope.root, file });
  const [feature, kindFolder, ...itemFolders] = folders;
  if (!scope.hasKindFolders) return { itemFolders: folders };
  return { feature, kindFolder, itemFolders };
}

type IsMainFileOfArgs = { file: string; folder: string };

export function isMainFileOf({ file, folder }: IsMainFileOfArgs) {
  return path.dirname(file) === folder && moduleName(file) === path.basename(folder);
}
