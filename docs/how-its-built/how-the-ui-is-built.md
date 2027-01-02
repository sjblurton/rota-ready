# How the UI is built

This page is for anyone curious about the UI, the part of Rota Ready you see and tap. You'll see how a phone changed its design, and how it's put together.

## It wasn't going to be a phone app

Only staff were going to get a phone version. Well into the project, I pictured somebody really using it in a restaurant, and saw they'd probably prefer to make the Rota on a phone.

My first try was the computer version made smaller. It seemed all right with a mouse, until I [opened it on my own phone](../developing/phone-testing.md). The buttons weren't thumb size, and the table scrolled left and right, so I couldn't see it all in one go. I wanted making a Rota to be really easy and super fast.

It has to be 10 times better than what people use now, from day one, or they go back to what they're used to, and it's really hard to get them to try again.

## Picking a time

I began with the normal time picker, any minute of any hour, which took ages. Then came 15-minute steps and one long list, because a Shift can finish at 3 a.m. On a phone that list was small for a finger and started at midnight, so picking a morning start meant scrolling past about 40 options. [That became silly](https://github.com/sjblurton/rota-ready/issues/872).

After a whole chat with AI about what's good with a thumb, the picker looks like one box and is [really two](../../apps/web/src/components/time-box/time-box.tsx). The hours are on the left, and a Shift's End begins at the hour you picked for the start, so there's not much scrolling. The minutes go in steps of 15 from 0, because most Shifts start on the hour.

| On a phone | On a computer |
|---|---|
| <img src="../../apps/web/e2e/__screens__/help/build-a-week/build-a-week-phone-step-3.png" width="300" alt="Add a Shift on a phone, with Start and End each a box of hours and minutes"> | <img src="../../apps/web/e2e/__screens__/help/build-a-week/build-a-week-step-3.png" width="300" alt="The same Start and End boxes in Add a Shift on a computer"> |

The computer uses it too, so the phone made the computer's better. It mainly comes from playing with it.

## Click it before it's built

I didn't always do this. A pull request, a change waiting for my yes, would arrive with everything working, and I didn't like the design. Then it was held up while the agents changed it, sometimes the logic too.

Now any design change bigger than a button starts as a clickable prototype. It's cheap to make, and I can tap through it. There are usually three options. Sometimes I like something from A and something from C, and the two make a D. Sometimes there's an idea I'd never have thought of.

Here are [three ways to draw a set-up list for a new pub](https://github.com/sjblurton/rota-ready/blob/a69cc820881d056bc47b0f47843e89e8a018a0bb/docs/mockups/first-steps/first-steps.html), a file to download and open, and [the screen one became](https://github.com/sjblurton/rota-ready/pull/1233).

The one we agree is a contract with the agent that builds it: [the build is checked against it](../mockups/README.md#design-check), and my reviews are faster.

## Bricks and recipes

I use [shadcn](https://ui.shadcn.com), components you copy into your own code. I'd used MUI before, another component library. shadcn uses Tailwind for its styling, which is faster, and shadcn helps with accessibility too.

I thought I'd barely restyle it. In fact I restyled its parts everywhere, copying the class names that set the look.

I could have closed each part up, say as one dialog for phones and one for computers. But I've had upgrades turn into a nightmare after parts were closed up and others opened again, "like opening trapdoors to let bits through".

So I made [bricks](../adr/0028-dialog-and-sheet-parts-get-their-look-from-bricks.md). A brick wraps a shadcn part and is used just like it, except that it doesn't accept a class name. Closed for looks, open for everything else.

Inside is a recipe: the classes for a phone or a computer, or for each size. Here's part of [the dialog's](../../apps/web/src/components/dialog-content/dialog-content.tsx):

```tsx
const computerWidth: Record<DialogSize, string> = {
  normal: '',
  medium: 'sm:max-w-md',
  wide: 'sm:max-w-xl',
  widest: 'sm:max-w-2xl',
};
```

Recipes came out of a grilling, where the AI questions me until we agree. We went back and forth on how to deal with the class names, and I suggested checking [Chakra UI's documentation on recipes](https://chakra-ui.com/docs/theming/recipes). I'd used it before and quite liked how it dealt with this. Component libraries are the only job they have, so they've probably spent a lot more time thinking about it than I ever have.

Some things are worth closing right up, such as a [password input](../../apps/web/src/features/users/components/password-input/password-input.tsx). You tell it whether this is signing in or a new password, not how shadcn works. If I swapped the library underneath, I'd only change its insides.

## Folders that grew up

It [started flat](https://github.com/sjblurton/rota-ready/tree/6423f942690bf3e10a465dfa28aadbfed2881b30/apps/web/src/components), because I wasn't sure where it was going. Soon one big components folder had no sensible order. Some code belongs to other code, like a family, so now it lives together:

```
apps/web/src/
  features/      one folder per part of the app, such as rota/
  components/    shared, and can't use a feature
  lib/           shared code underneath, and can't either
  routes/        which page is at which address
  shadcn/        shadcn's own files
  i18n/          the words on screen
```

I [didn't group by page](../adr/0008-feature-folders-for-apps-web.md), because a form that adds a Staff Member might be wanted in more than one place, and [the Rota uses that one](../../apps/web/src/features/rota/components/rota-page/add-row-form/new-staff-member/new-staff-member-row-dialog/new-staff-member-row-dialog.tsx).

The rest stays private where it can. "We're only exporting the parents or the uncles. We're not exporting the children." [A lint rule](../../packages/eslint-config/src/rules/private-children.ts), a check that runs on the code, locks that in.

[Building UI](../building-ui.md) has the rules themselves.
