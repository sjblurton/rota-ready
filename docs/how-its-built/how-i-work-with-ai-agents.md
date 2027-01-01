# How I work with AI agents

This page is for anyone curious how Rota Ready gets built when AI writes the code. You'll see what agents do alone, what I check and how a slip becomes a rule.

I've written very, very little of this code myself. My time goes on planning with Claude, and I review more code than I ever have.

```mermaid
flowchart TD
    A[I plan with Claude] --> B[Agents build]
    B --> C[AI reviewers read it and try it]
    C --> D[I check and merge]
    D --> E[Retro: we look back]
    E -->|Better skills and rules| A
```

## Planning comes first

I often don't know what I want, or why, until Claude [starts questioning me](https://github.com/mattpocock/skills/blob/main/skills/engineering/grill-with-docs/SKILL.md). So I talk instead of typing, and say everything on my mind, even if it's vague.

That becomes a spec, which says what done looks like, and tickets. Without a good definition, Claude doesn't know what to make.

I was a head chef, so I know rotas from writing them and working to them. I couldn't plan a fantasy football app, because I don't play it.

## A sprint is a day

I set agents off at bedtime, when I'm brushing my teeth, and at mealtimes, with a goal for [`/go`](../../.claude/skills/go/SKILL.md). In the morning I review. In one day that's about what I'd write by hand in a normal sprint, a team's fixed block of work.

They can have six big pull requests, changes waiting for my yes, open at once, plus small ones. Only one of the six can be something new. The rest follow patterns I've already settled.

I learned that the hard way. I left Claude running overnight, and about six tickets got built on one new piece of code. I didn't like how it was written, so it all had to be rewritten. Now the first of anything new is built alone, until I've approved it.

## The tester I didn't have

An office team has a tester. Now I have one too: [a reviewer that can only use the app](../../.claude/skills/browser-review/SKILL.md), and tries to break it. It gets the app into weird states I wouldn't necessarily put it in.

When it [tried editing a Shift](https://github.com/sjblurton/rota-ready/pull/1175#issuecomment-8238613439), four of its six attempts to break it found a problem. With the server down, pressing Save changes never said the change wasn't saved.

Not having it from the start is my biggest regret.

## What I check

First, how risky is it? A bot labels some changes [merge with care](../../.github/scripts/merge-with-care.mjs). On those I ask what breaks if I get it wrong, and how I'd unbreak it.

For a new feature of a familiar kind, in this order:

1. [The test report](https://github.com/sjblurton/rota-ready/pull/1417#issuecomment-8259546652). Which new lines aren't tested?
2. The browser reviewer's report, if there is one. A quick skim.
3. The description, all of it, with before and after pictures.
4. For a bigger change, I click around to see how it feels for a human.
5. Often, a real phone. The AI has no fingers for a touch screen.
6. The code, always at least a skim.

Something new starts as [clickable prototypes](../mockups/README.md) I can play with, and the build is compared with the one we agreed.

Looking still matters. I saw in a picture that [Tom Okafor's Thursday was all red](https://github.com/sjblurton/rota-ready/pull/1417#discussion_r5110967334). Tom, from the made-up test data, was only Unavailable before 12:00, so I said it should be half red. It was changed. No reviewer had reported it.

## A slip becomes a rule

The [retro](https://github.com/mattpocock/skills/blob/main/skills/engineering/retro/SKILL.md) is one of my favourite skills, a set of steps Claude follows. It goes back through about a day's work, and three or four jobs come out. It really pushes the project forward.

- **A lint rule.** Both code reviews missed some [deeply nested code](https://github.com/sjblurton/rota-ready/issues/1326). Now [lint, a check that runs on the code,](../../packages/eslint-config/src/configs/deep-nesting.ts) refuses it.
- **A hook.** An agent [ran a git merge in my own copy of the code](https://github.com/sjblurton/rota-ready/issues/119). Now [a hook, a script that checks each command, blocks that](../../.claude/hooks/guard-main-checkout.mjs).
- **A reviewer.** In one session, [only 6 of 44 code reviews opened the testing guide](https://github.com/sjblurton/rota-ready/issues/1269). So we added one that checks the written rules.

Once I thought my laptop was struggling, so we logged a whole session. It probably wasn't the laptop: test runs were [queuing behind the browser reviewer](https://github.com/sjblurton/rota-ready/issues/1458). Soon I had loads more to review, and I was the bottleneck again. I should be.

It's just like working with humans really. The AI is really good and really fast at writing syntax. It just needs guidance.
