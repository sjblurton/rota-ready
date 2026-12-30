# Send the Owner a phone link

Follow this when the Owner asks for a link to test a PR on their phone. The commands and what the copy does are in [Test a pull request on your phone](../developing/phone-testing.md).

## Make the link

- Run `pnpm phone-test <pr>` from the main checkout. Add `--wifi` only when the Owner is on the home Wi-Fi and asks for it.
- If the command fails, send the Owner its message and stop. Never work around it. When it says Cloudflare Access isn't protecting the address, don't open the tunnel by hand or send the link: the seeded password is public and Draft with AI can spend money.
- Run one link at a time. Stop an earlier one only once the Owner has finished with it, and never stop a link you didn't start.

## Reply

Send all three, in this order:

1. The link, as the command printed it.
2. The sign-in, as the command printed it. The Owner meets the Cloudflare Access login first, with their own email.
3. Numbered test steps for a phone. Start from the PR's *Test it yourself* section and name the screen, the button to tap and what to see. Begin at the sign-in, end with the step that proves the change, and say which seeded values set off any rule.

For a Manager, give `manager@seeded.com`, password `seeded`. A ticket seed's sign-in (`<issue>@seeded.com`) isn't in the copy.

A step that needs a real Claude call or a real email can't be done this way. Say so, and don't turn either on.

When the Owner tests PRs one after another, ask them to check the badge before the first step.

## Afterwards

- After you push a fix, stop the link and start it again.
- When the Owner is done, run `pnpm phone-test:stop <pr>`. Don't stop processes by hand. If something is still running, run it again. If it says a process id belongs to something else, tell the Owner and don't use `--forget` yourself.
