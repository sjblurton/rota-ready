# Draft with AI is fair in a fixed order, and the server does the sums

Draft with AI used to copy recent Weeks and keep people "near" their Target Hours, so whoever had a heavy Week last month often had another. The fairness spec (#1255) changes that. This records the two decisions every part of it rests on: what wins when its wishes conflict, and who works them out.

## What wins, highest first

1. The hard rules, Maximum Hours included, and no second Week in a row with a sixth day.
2. The Shift Needs, or the recent pattern where there are none.
3. The Owner's instructions for the Week.
4. The Staff Member's note.
5. Fairness.
6. The recent pattern of who works when.

So a draft never leaves a Shift Need unfilled to give time back, and a note such as "wants every hour going" beats a day off. This keeps the decision of 2026-12-13 that Shift Needs win over instructions (#532). The sixth-day rule in the first line arrives with #1261.

Only the hard rules are enforced when a Shift is saved (ADR-0015). The rest is in the prompt. Fairness is never enforced, because a person may want the extra hours: the app warns or marks, and blocks only what can't be.

## The server does the sums

The model is told results, such as "owed a full day off" or "about 8 h short, room for one more Shift", with the hours to aim for. It is never asked to work out a balance. Adding up eight Weeks of Shifts is something a model can get wrong without anyone noticing, and the screens that list who is owed what (#1264) need the same numbers.

The sums are a pure function in `packages/shared` (`timeBalanceOf`), loaded for a whole team by `apps/api/src/modules/fairness/`. The prompt gets them in a `<fairness>` block, one line for each Staff Member and thing to say, so a new fairness rule adds lines there.

## The balance

- A Week counts when the drafted Department has a Shift in it, from the first Week the Staff Member was on a Rota. Their Shifts in every Department count, Drafts included.
- A day on an Unavailable date counts as if they had worked their share of the target, on the weekdays they can work. The same share comes off the target of the Week being drafted.
- A later Week pays off an earlier one at face value: 8 hours over, then 8 under, leaves nothing. What is left counts in full for four Weeks, then a fifth less each Week until it is gone after eight. A plain total of the last few Weeks would owe somebody hours again, or take them again, when one half of such a pair dropped out before the other.
- A day is the middle length of the days they worked in the last eight Weeks. With fewer than three, it's the middle day of the others in their usual Role, or 8 hours.
- Less than half a day is left alone. A day or more owed is a full day off, and no more than one is given in a Week. Half a day or more short is one more Shift, or longer Shifts for somebody who already works as many days as they can, again up to one day's worth.
