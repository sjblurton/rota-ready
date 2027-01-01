import fs from 'node:fs';
import path from 'node:path';
import type { Rule } from 'eslint';
import { repositoryLayout, TEST_FOLDER, TEST_SUFFIX, testSubject, utilitiesFolderNames } from './repo-layout.ts';

type CodeFileBesideArguments = { codeFolder: string; name: string };

function findCodeFile({ codeFolder, name }: CodeFileBesideArguments) {
  const candidates = [codeFolder, ...utilitiesFolderNames.map((folder) => path.join(codeFolder, folder))];
  return candidates.map((folder) => path.join(folder, `${name}.ts`)).find((file) => fs.existsSync(file)) ?? null;
}

export function testPlacement(root: string): Rule.RuleModule {
  const { apiRoutes, apiSrc } = repositoryLayout(root);
  const inSource = (file: string) => path.relative(apiSrc, file);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        notBesideItsFile:
          'A test of a whole endpoint, area or module lives in a __test__/ folder beside the code it covers, and only a unit test sits beside the one file it is named for. Move this test to {{destination}} (ADR-0024).',
        notInTestFolder:
          'This test is named for {{codeFile}}, so it is a unit test and sits beside that file. Move it to {{destination}} (ADR-0024).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const file = context.filename;
          const isUnderSource = file.startsWith(apiSrc + path.sep);
          if (!isUnderSource || !file.endsWith(TEST_SUFFIX)) {
            return;
          }
          const folder = path.dirname(file);
          const name = testSubject(file);
          const foldersFromSource = inSource(folder).split(path.sep);
          const testFolderDepth = foldersFromSource.indexOf(TEST_FOLDER);
          const isInTestFolder = testFolderDepth !== -1;
          const isAreaRoot = (candidate: string) => path.dirname(candidate) === apiRoutes;
          const testedFolder = path.join(apiSrc, ...foldersFromSource.slice(0, testFolderDepth));
          const misplacedSubject =
            isInTestFolder && !isAreaRoot(testedFolder) ? findCodeFile({ codeFolder: testedFolder, name }) : null;
          if (misplacedSubject) {
            const destination = inSource(path.join(path.dirname(misplacedSubject), path.basename(file)));
            context.report({
              node,
              messageId: 'notInTestFolder',
              data: { codeFile: path.basename(misplacedSubject), destination },
            });
          }
          if (isInTestFolder) {
            return;
          }
          if (!isAreaRoot(folder) && fs.existsSync(path.join(folder, `${name}.ts`))) {
            return;
          }
          const isInUtilitiesFolder = utilitiesFolderNames.includes(path.basename(folder));
          const codeFolder = isInUtilitiesFolder ? path.dirname(folder) : folder;
          const destination = inSource(path.join(codeFolder, TEST_FOLDER, path.basename(file)));
          context.report({ node, messageId: 'notBesideItsFile', data: { destination } });
        },
      };
    },
  };
}
