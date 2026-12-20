import fs from 'node:fs';
import path from 'node:path';
import type { Rule } from 'eslint';
import {
  isMainFileOf,
  moduleName,
  type RepositoryLayout as RepositoryLayout,
  repositoryLayout as repositoryLayout,
  webPlacement,
} from './repo-layout.ts';

const featureKinds = new Set(['components', 'hooks', 'queries', 'utils', 'schemas']);

const itemNameOf = (file: string) => moduleName(file).replace(/\.test$/, '');

interface Problem {
  messageId: string;
  data?: Record<string, string>;
}

type HasMainFileArguments = { folder: string; file: string };

function hasMainFile({ folder, file }: HasMainFileArguments) {
  const main = path.join(folder, path.basename(folder));
  return isMainFileOf({ file, folder }) || fs.existsSync(`${main}.ts`) || fs.existsSync(`${main}.tsx`);
}

function itemFolderProblem(layout: RepositoryLayout, file: string): Problem | null {
  const placement = webPlacement(layout, file);
  if (!placement) {
    return null;
  }
  const { feature, kindFolder = '', itemFolders } = placement;
  if (feature && !featureKinds.has(path.basename(kindFolder))) {
    return { messageId: 'notInKindFolder' };
  }
  if (itemFolders.length === 0) {
    const item = itemNameOf(file);
    const suggested = path.join(path.basename(path.dirname(file)), item, path.basename(file));
    return { messageId: 'notInItemFolder', data: { suggested } };
  }
  const folderWithoutMain = itemFolders.find((folder) => !hasMainFile({ folder, file }));
  return folderWithoutMain ? { messageId: 'noMainFile', data: { folder: path.basename(folderWithoutMain) } } : null;
}

export function itemFolders(root: string): Rule.RuleModule {
  const layout = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        notInKindFolder:
          "A feature's files sit in its components/, hooks/, queries/, utils/ or schemas/ folder, each in its item's folder (ADR-0018).",
        notInItemFolder: "Every file sits in its item's folder, such as {{suggested}} (ADR-0018).",
        noMainFile:
          'The item folder {{folder}}/ needs a main file named after it, {{folder}}.ts or {{folder}}.tsx (ADR-0018).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const problem = itemFolderProblem(layout, context.filename);
          if (problem) {
            context.report({ node, loc: { line: 1, column: 0 }, ...problem });
          }
        },
      };
    },
  };
}
