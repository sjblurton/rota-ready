# Writing a page

For anyone who writes or reviews a page that people read in this repo. It gives you the six rules for such a page, and who checks each one.

Pages for agents, the instructions AI coding tools read, don't follow these rules. A review only asks that they are true and that they say each thing once.

## The six rules

1. **One page, one job.** A page helps you do something, look something up, or understand why.
2. **The first two sentences say who it's for and what they'll get.**
3. **Plain British English.** Use British spelling, words and idioms: a pub, not a bar, and bar staff, not bartenders. Pass the [unslop checklist](../../.claude/skills/unslop/SKILL.md), which removes wording typical of AI. Explain each technical term the first time you use it.
4. **Say it once, and link to it everywhere else.**
5. **Stay inside the word limit.** At most 500 words for the README, 900 for a how-it's-built page and 1,000 for a developer page. Going over needs a reason in the pull request.
6. **Use a picture, diagram or short example where it saves a paragraph.**

Rule 1 comes from [Diátaxis](https://diataxis.fr), a way of sorting documentation by what the reader is trying to do.

## Who checks what

A script checks word counts and links. Run it before you push:

```sh
pnpm check:docs
```

It refuses:

- a link to a file or a heading in the repo that isn't there, on any Markdown page
- a page over its limit in `docs/developing/` or `docs/how-its-built/`

It doesn't count code blocks, diagrams written as code, pictures or link addresses. The README isn't held to its limit yet: it joins when it is rewritten. The script doesn't open links to other websites.

The script has no way to accept a long page. A page in those two folders that needs to go over also needs a change to [the script](../../.github/scripts/check-docs.mjs), with the reason in the pull request.

Review checks the rest. A pull request is held up for something untrue, a command that doesn't work, or a claim about the Owner that they didn't make. Comments on wording and style are suggestions.
