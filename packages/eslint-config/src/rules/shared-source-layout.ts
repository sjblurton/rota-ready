import fs from 'node:fs';
import path from 'node:path';
import type { Rule } from 'eslint';
import { repositoryLayout, TEST_SUFFIX, testSubject } from './repo-layout.ts';

const ENTRY_FILE = 'index.ts';

function subjectFolders(sharedSource: string) {
  return fs
    .readdirSync(sharedSource, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
}

type FindCodeFileArguments = { sharedSource: string; name: string };

function findCodeFile({ sharedSource, name }: FindCodeFileArguments) {
  return (
    subjectFolders(sharedSource)
      .map((folder) => path.join(sharedSource, folder, `${name}.ts`))
      .find((file) => fs.existsSync(file)) ?? null
  );
}

export function sharedSourceLayout(root: string): Rule.RuleModule {
  const { sharedSrc: sharedSource } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        notInSubjectFolder:
          'packages/shared/src holds only index.ts. Move this file into the folder for its subject: {{folders}} (ADR-0025).',
        notBesideItsFile:
          'A unit test sits beside the one file it is named for. Move this test to {{destination}} (ADR-0025).',
        namedForNoFile:
          'A unit test is named for the file it tests, with its name before the first dot, and no file in packages/shared/src is called {{name}}.ts. Rename this test for its file and put it beside it (ADR-0025).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const file = context.filename;
          if (!file.startsWith(sharedSource + path.sep)) {
            return;
          }
          const folder = path.dirname(file);
          const isAtTopLevel = folder === sharedSource;
          if (isAtTopLevel && path.basename(file) !== ENTRY_FILE) {
            context.report({
              node,
              messageId: 'notInSubjectFolder',
              data: { folders: subjectFolders(sharedSource).join('/, ') + '/' },
            });
          }
          if (isAtTopLevel || !file.endsWith(TEST_SUFFIX)) {
            return;
          }
          const name = testSubject(file);
          if (fs.existsSync(path.join(folder, `${name}.ts`))) {
            return;
          }
          const codeFile = findCodeFile({ sharedSource, name });
          if (!codeFile) {
            context.report({ node, messageId: 'namedForNoFile', data: { name } });
            return;
          }
          const destination = path.relative(sharedSource, path.join(path.dirname(codeFile), path.basename(file)));
          context.report({ node, messageId: 'notBesideItsFile', data: { destination: `src/${destination}` } });
        },
      };
    },
  };
}
