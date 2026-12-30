# The project board

This page is for anyone who wants to see what's planned, or to move a ticket. It explains the two boards on GitHub and what their columns mean.

A ticket is a GitHub issue, one piece of work. The boards are GitHub Projects:

- [Rota Ready: future work](https://github.com/users/sjblurton/projects/2) is the one in use.
- [Rota Ready MVP](https://github.com/users/sjblurton/projects/1) holds the tickets for the first version. MVP means minimum viable product, the smallest version worth using.

## What was planned

Each large piece of work starts as a spec, also called a PRD (product requirements document):

- [The first version](https://github.com/sjblurton/rota-ready/issues/1)
- [Draft with AI](https://github.com/sjblurton/rota-ready/issues/188)
- [Pro, the paid Plan](https://github.com/sjblurton/rota-ready/issues/152), from a [map of its decisions](https://github.com/sjblurton/rota-ready/issues/140). Nothing is for sale yet.

One idea has no ticket yet: open Shifts, which nobody is assigned to.

## Status

| Status | Meaning |
| --- | --- |
| Backlog | Low priority. It may move up |
| Todo | Ready to be picked up |
| In Progress | Being worked on |
| In Review | A pull request is open |
| Done | Merged |

## Theme

Every ticket has a Theme: Product, Engineering, Agent workflow (the rules and tools for AI agents), Paid version or Restaurant trial.

A low-priority ticket goes to Backlog, with its Theme's `future:` label, such as `future: product`. Paid version's label is `future: paid`, and Restaurant trial has none.

## From the command line

`pnpm board` reads and edits the future work board. You need the [GitHub command line](https://cli.github.com/), signed in with access to the board.

```sh
pnpm board Todo
pnpm board set <issue> Status "In Review"
```

[The issue tracker rules](../agents/issue-tracker.md#project-board), written for AI agents, list the other commands.
