# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.

## `design-check`

Not a triage state: it goes beside one. The ticket's PR gets a design check (`docs/mockups/README.md`, **Design check**).

## Backlog: the `future:` labels

A low-priority ticket goes to the backlog. It gets one `future:` label for its theme in place of a triage label, and no `ready-for-agent`, so no agent picks it up.

| Label                    | Theme on the project board | Use for                               |
| ------------------------ | -------------------------- | ------------------------------------- |
| `future: product`        | Product                    | Product work for later                |
| `future: engineering`    | Engineering                | CI, tests and tooling for later       |
| `future: agent workflow` | Agent workflow             | Agent skills and guardrails for later |
| `future: paid`           | Paid version               | Needs a paid plan, domain or service  |

- When triage decides a ticket is low priority, remove `needs-triage`, add the matching `future:` label, and set its board Status to Backlog.
- Never add `ready-for-agent` to a ticket that has a `future:` label. To move a ticket out of the backlog, the maintainer removes the `future:` label and triages it again.
- A `Small fixes:` list is the exception to needing the maintainer: once it has enough lines, whoever added the last one takes its `future:` label off, then adds `ready-for-agent` (`.claude/skills/browser-review/SKILL.md`, **Small-fix lists**).
- `future: paid` tickets stay in the backlog until the maintainer agrees to the cost.
