# How the AI drafts a Rota

This page is for anyone curious about Draft with AI, where Claude, an AI model, fills in a week's Rota for one Department, such as the kitchen. You'll see why it adds one Shift at a time, what checks each Shift and how I've tried to make it fair.

## One Shift at a time

I think the AI suggested adding one Shift at a time, while it was questioning me about my plan. My main reason is time. I don't want to sit with loading spinners while it decides the whole week. The loading state is the Rota itself: it adds a Shift, then another, like watching an AI think. And when it can't fill any more, what would it do if everything had been sent at once? It's just a better user experience.

The server [saves and sends each Shift as Claude proposes it](../adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md), so pressing Stop keeps the ones already there.

```mermaid
flowchart TD
    A[Claude proposes one Shift] --> B{The server checks it}
    B -->|Passes| C[Saved, and shown on the Rota]
    B -->|Breaks a rule| D[Skipped, with the reason]
    C --> E[Claude is told it was added]
    D --> F[Claude is told why, and can try something else]
```

## What Claude is told

[The prompt](../../apps/api/src/routes/rota/draft/service-utils/draft-prompt.ts) holds the week's opening hours and the Shift Needs, which say how many people of each Role, such as chef, a day needs. For each person it has their name, Roles, hours, notes and when they're Unavailable. It also gets recent Published weeks and anything typed into the instructions box. It doesn't get email addresses or phone numbers.

## What checks each Shift

Claude can't write to the database. It can only [propose a Shift](../../apps/api/src/routes/rota/draft/service-utils/draft-save-proposal.ts), and the server checks it first. Among those checks are [six rules](../../packages/shared/src/rota/shift-rules.ts):

- no overlapping Shifts
- nothing while somebody is Unavailable
- nobody over their Maximum Hours
- 11 hours' rest between working days
- nothing on a closed day, or too long after closing
- only Roles the person can work

## When it can't fill a Shift

Sometimes you're understaffed. Somebody's on holiday, somebody's off sick, and somebody has to work more that week. So each person can have Target Hours, the hours they want, and Maximum Hours, the most they can work. Target Hours can be passed. Maximum Hours can't, by the AI.

Going over is for a human to decide. The manager goes round and asks, and usually takes one for the team. It shouldn't be a decision an AI makes, and the AI can't do the Shift.

So the draft leaves the Shift empty. [The server then lists](../../apps/api/src/routes/rota/get-shortfalls/get-shortfalls-service.ts) each person with that Role, and what stops them or that they could take it.

## It's a draft

It's meant to speed you up, and it does need checking. Susan's on Monday but you want her to cover Tuesday, and you want Anne on Monday but she's already on Tuesday, so you just swap the names. No filling in hours. An hour's work by hand could become 10 minutes. That's my estimate, not a measurement.

## Making it fairer

The first draft wasn't much use. It only tried to fill the Shifts, so the same person got every weekend. Copy Last Week already did that.

Now [the server does the sums](../adr/0030-fairness-the-server-does-the-sums.md) and tells Claude the results:

- Somebody far enough over their Target Hours is [owed a half or full day off](../../packages/shared/src/rota/time-balance.ts).
- Somebody far enough under gets more hours, if there's a Shift Need to fill.
- [Saturdays, Sundays and late Shifts are shared](../../packages/shared/src/rota/fair-share.ts) in proportion to Target Hours, or recent hours where none are set, among people who can do the work. Somebody who can only work a day or two keeps those days.

The six rules are enforced. So is [one more, for drafts only](../adr/0030-fairness-the-server-does-the-sums.md): no sixth day two Weeks in a row. Fairness isn't, because a person may want the extra hours. Claude is asked to follow it, and it might not.

## Proving it

I made some changes, ran it a few times and kept the results before making the next ones. Then I tested new prompting on the same dates, with the same bank holidays and the same data. Without that there's no like-for-like test. [A script](../../apps/api/scripts/draft-fairness.ts) builds that made-up history, and the results from before the fairness changes cover [an ordinary week](../draft-fairness/before/ordinary.md) and [a bank holiday week](../draft-fairness/before/bank-holiday.md).

For example, [when weekend sharing was added](https://github.com/sjblurton/rota-ready/pull/1491), a made-up chef who had worked every recent Saturday got the next one in 7 drafts of 8 before, and none of 8 after. Late Shifts didn't move for that team, as nobody else could take one.

The real test will be people using it, and that hasn't happened yet.

To try it yourself, [turn Draft with AI on](../developing/draft-with-ai.md) on your own computer.
