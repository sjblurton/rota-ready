import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll } from 'vitest';
import { noSwappableParameters } from './no-swappable-parameters.ts';

const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'no-swappable-parameters-'));
const filename = path.join(temporaryRoot, 'file.ts');
fs.writeFileSync(filename, 'export {};\n');
fs.writeFileSync(
  path.join(temporaryRoot, 'tsconfig.json'),
  JSON.stringify({ compilerOptions: { strict: true, target: 'esnext' }, include: ['file.ts'] }),
);
afterAll(() => {
  fs.rmSync(temporaryRoot, { recursive: true, force: true });
});

const refusal = (names: string) =>
  `These still compile in the wrong order: ${names}. Take them as fields of one object, { ${names} }, and keep a database client or transaction first, on its own.`;

new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { project: './tsconfig.json', tsconfigRootDir: temporaryRoot },
  },
}).run('no-swappable-parameters', noSwappableParameters, {
  valid: [
    ['one object', 'function manifestFor({ id, name }: { id: string; name: string }) {}'],
    ['two different primitives', 'function add(name: string, count: number) {}'],
    ['a set of words beside a string, which compiles one way', "function at(day: 'mon' | 'tue', name: string) {}"],
    [
      'two ids branded apart',
      "type Venue = string & { of: 'venue' }; type Role = string & { of: 'role' }; function find(venue: Venue, role: Role) {}",
    ],
    [
      'two wider types that only share a narrower one',
      'function at(a: string | number, b: string | boolean, c: string) {}',
    ],
    ['two unions with an object in them', 'function between(from: string | Date, to: string | Date) {}'],
    ['two words of one each beside a string', "function at(a: 'mon', b: 'tue', c: string) {}"],
    ['a union beside one of its members', 'function at(value: string | number, name: string) {}'],
    ['two objects of one type', 'function between(from: Date, to: Date) {}'],
    ['two lists of one type', 'function both(first: string[], second: string[]) {}'],
    ['a callback at a sort', 'const sorted = ["b"].toSorted((a: string, b: string) => a.localeCompare(b));'],
    [
      'a function whose type sets its parameters',
      'const byName: (a: string, b: string) => number = (a, b) => a.localeCompare(b);',
    ],
    ['a method of an object', 'const format = { join(a: string, b: string) {} };'],
    ['the type of this beside one argument', 'function greet(this: string, name: string) {}'],
    ['two of a generic with no constraint', 'function pair<T>(first: T, second: T) {}'],
    [
      'a class property whose type sets its parameters',
      'class Names { byName: (a: string, b: string) => number = (a, b) => a.localeCompare(b); }',
    ],
  ].map(([name = '', code = '']) => ({ name, code, filename })),
  invalid: [
    ['two strings', 'function manifestFor(id: string, name: string) {}', 'id, name'],
    ['two numbers', 'function size(width: number, height: number) {}', 'width, height'],
    ['two booleans', 'function show(open: boolean, busy: boolean) {}', 'open, busy'],
    ['two bigints', 'function add(first: bigint, second: bigint) {}', 'first, second'],
    ['two symbols', 'function same(first: symbol, second: symbol) {}', 'first, second'],
    ['two of one type apart in the list', 'function at(from: string, count: number, to: string) {}', 'from, to'],
    ['three of one type', 'function at(a: string, b: string, c: string) {}', 'a, b, c'],
    [
      'two type aliases of string',
      'type Time = string; function isNextDay(time: Time, runsFrom: string) {}',
      'time, runsFrom',
    ],
    ['defaults with no type written', "function link(path = '', text = '') {}", 'path, text'],
    ['an optional one', 'function greet(name: string, title?: string) {}', 'name, title'],
    ['one that may be null', 'function greet(name: string, title: string | null) {}', 'name, title'],
    ['two of one set of words', "type Day = 'mon' | 'tue'; function between(from: Day, to: Day) {}", 'from, to'],
    ['two template strings', 'function between(from: `${number}`, to: `${number}`) {}', 'from, to'],
    ['two of one enum', 'enum Day { Mon, Tue } function between(from: Day, to: Day) {}', 'from, to'],
    ['two generic strings', 'function join<A extends string, B extends string>(a: A, b: B) {}', 'a, b'],
    [
      'two branded the same way',
      "type Id = string & { of: 'id' }; function merge(from: Id, into: Id) {}",
      'from, into',
    ],
    ['an arrow function with a name', 'const link = (path: string, text: string) => path + text;', 'path, text'],
    ['a function expression with a name', 'const link = function (path: string, text: string) {};', 'path, text'],
    ['a class method', 'class Links { to(path: string, text: string) {} }', 'path, text'],
    ['a constructor', 'class Link { constructor(readonly path: string, readonly text = "") {} }', 'path, text'],
    ['an arrow function on a class', 'class Links { to = (path: string, text: string) => path + text; }', 'path, text'],
  ].map(([name = '', code = '', names = '']) => ({ name, code, filename, errors: [{ message: refusal(names) }] })),
});
