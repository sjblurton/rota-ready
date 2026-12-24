import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'board.sh');

const fakeGh = `#!/usr/bin/env bash
if [ "$2" = -i ]; then printf 'X-Ratelimit-Remaining: 0\\r\\nX-Ratelimit-Reset: 1798070880\\r\\n'; exit 1; fi
echo "$*" >> "$ROOT/calls"
if [ -n "$REFUSED" ]; then echo "gh: API rate limit already exceeded for user ID 1." >&2; exit 1; fi
if [ "$2" = graphql ]; then exit; fi
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in
    */fields) name=fields ;;
    */items/*) name=patch; cat > "$ROOT/patched" ;;
    */items*) name=items ;;
    users/sjblurton/projectsV2/2) name=project ;;
  esac
  [ "$argument" = POST ] && { echo "gh: Content already exists in this project (HTTP 422)" >&2; exit 1; }
  previous=$argument
done
if [ "$name" = "$REFUSED_READ" ]; then echo "gh: API rate limit already exceeded for user ID 1." >&2; exit 1; fi
[ "$name" = patch ] && exit
jq -r "\${filter:-.}" "$ROOT/$name.json"
`;

const fields = [
  { id: 1, name: 'Status', options: [{ id: 'aaa', name: { raw: 'In Review' } }] },
  { id: 2, name: 'Theme', options: [{ id: 'bbb', name: { raw: 'Product' } }] },
];

function item(number, status) {
  return {
    id: number * 100,
    node_id: `node-${number}`,
    content: { number, title: `Ticket ${number}` },
    fields: [
      { name: 'Status', value: { name: { raw: status } } },
      { name: 'Theme', value: null },
    ],
  };
}

describe('board', () => {
  let root;
  let result;

  function board(boardArguments, env) {
    return spawnSync(script, boardArguments, {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, ROOT: root, ...env },
    });
  }

  function calls() {
    return readFileSync(path.join(root, 'calls'), 'utf8');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'board-'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
    writeFileSync(path.join(root, 'fields.json'), JSON.stringify(fields));
    writeFileSync(path.join(root, 'items.json'), JSON.stringify([item(12, 'Todo'), item(120, 'Done')]));
    writeFileSync(path.join(root, 'project.json'), JSON.stringify({ node_id: 'project-node' }));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when asked for a Status', () => {
    beforeEach(() => {
      result = board(['In Review']);
    });

    it('asks GitHub for only that Status', () => {
      expect(calls()).toContain('q=status:"In Review"');
    });

    it('prints each item with its Status and Theme', () => {
      expect(result.stdout).toBe('#12\tTodo\t-\tTicket 12\n#120\tDone\t-\tTicket 120\n');
    });
  });

  describe('when asked for one ticket', () => {
    beforeEach(() => {
      result = board(['12']);
    });

    it('leaves out other items the search matched', () => {
      expect(result.stdout).toBe('#12\tTodo\t-\tTicket 12\n');
    });
  });

  describe('when the ticket is not on the board', () => {
    beforeEach(() => {
      result = board(['99']);
    });

    it('says how to add it', () => {
      expect([result.status, result.stderr]).toEqual([1, expect.stringContaining('pnpm board add 99')]);
    });
  });

  describe('when a field is set', () => {
    beforeEach(() => {
      result = board(['set', '12', 'Status', 'In Review']);
    });

    it('sends the ids of the field and the option', () => {
      const sent = readFileSync(path.join(root, 'patched'), 'utf8');
      expect(JSON.parse(sent)).toEqual({
        fields: [{ id: 1, value: 'aaa' }],
      });
    });

    it('edits that ticket and no other', () => {
      expect(calls()).toContain('users/sjblurton/projectsV2/2/items/1200 ');
    });

    it('makes no GraphQL call', () => {
      expect(calls()).not.toContain('graphql');
    });
  });

  describe('when the option does not exist', () => {
    beforeEach(() => {
      result = board(['set', '12', 'Status', 'Doing']);
    });

    it('refuses it', () => {
      expect([result.status, result.stderr]).toEqual([64, 'The board has no Status called "Doing".\n']);
    });
  });

  describe('when the ticket is already on the board', () => {
    beforeEach(() => {
      result = board(['add', '12']);
    });

    it('says so and succeeds', () => {
      expect([result.status, result.stdout]).toEqual([0, '#12 is already on the board.\n']);
    });
  });

  describe('when a ticket is moved under another', () => {
    beforeEach(() => {
      result = board(['move', '12', '120']);
    });

    it('names both items to GitHub', () => {
      expect(calls()).toContain('item=node-12 -f after=node-120');
    });
  });

  describe('when a ticket is moved to the top', () => {
    beforeEach(() => {
      result = board(['move', '12']);
    });

    it('names no item above it', () => {
      expect([result.status, calls().includes('after=')]).toEqual([0, false]);
    });
  });

  const notice = "GitHub's REST rate limit is used up; it resets at 00:08 UTC.\n";

  describe.each([
    ['set', ['set', '12', 'Status', 'In Review']],
    ['move', ['move', '12']],
  ])('when only the items read is refused during %s', (_, boardArguments) => {
    beforeEach(() => {
      result = board(boardArguments, { REFUSED_READ: 'items' });
    });

    it('shows that error and nothing about the ticket missing', () => {
      expect([result.status, result.stderr]).toEqual([1, notice]);
    });
  });

  describe('when only the fields read is refused for one ticket', () => {
    beforeEach(() => {
      result = board(['12'], { REFUSED_READ: 'fields' });
    });

    it('fails without printing the ticket', () => {
      expect([result.status, result.stdout, result.stderr]).toEqual([1, '', notice]);
    });
  });

  describe('when every read is refused for one ticket', () => {
    beforeEach(() => {
      result = board(['12'], { REFUSED: 'yes' });
    });

    it('names the limit once', () => {
      expect([result.status, result.stderr]).toEqual([1, notice]);
    });
  });

  describe('when GitHub refuses for a rate limit', () => {
    beforeEach(() => {
      result = board(['Todo'], { REFUSED: 'yes' });
    });

    it('names the limit and its reset time', () => {
      expect([result.status, result.stderr]).toEqual([
        1,
        "GitHub's REST rate limit is used up; it resets at 00:08 UTC.\n",
      ]);
    });
  });
});
