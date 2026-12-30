# Format your code

This page is for developers about to commit a change. It covers the formatter, the check that runs on each commit, and one setting that keeps `git blame` useful.

## Format

Prettier, a tool that lays out code the same way for everyone, has its settings in [`.prettierrc.json`](../../.prettierrc.json).

```sh
pnpm format
```

CI, the checks GitHub runs on a pull request, fails if anything isn't formatted. To check without changing files, run `pnpm format:check`.

[`.prettierignore`](../../.prettierignore) lists what Prettier leaves alone, such as Markdown, migrations and the files the shadcn tool writes. If you use VS Code with the Prettier extension, [the repo's settings](../../.vscode/settings.json) format each file when you save it.

## The commit hook

`pnpm install` sets up a commit hook, a script Git runs before it saves a commit. It lints the JavaScript and TypeScript files you've staged, which means it looks for mistakes in them, and refuses the commit if it finds one. Fix what it reports rather than skipping it.

## Skip the big reformat in `git blame`

`git blame` shows who last changed each line. One commit reformatted the whole repo with Prettier, and [`.git-blame-ignore-revs`](../../.git-blame-ignore-revs) lists it. GitHub's blame view already skips it. To make your own `git blame` skip it too, run this once in your copy:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```
