# Turn on account emails

This page is for whoever looks after the live Rota Ready. By the end, new Users confirm their email address and can reset a forgotten password.

You need the Resend, Cloudflare, Supabase and Render dashboards. [Production settings](production-settings.md#production-auth-and-email-settings) records what each is set to.

## Turn on email confirmation

Do these in order. If you switch **Confirm email** on before step 3, new Users can't get in, because Supabase's built-in sender can't reach them.

1. **Resend:** add the domain `rotaready.dev` and keep the records it lists.
2. **Cloudflare:** add each of those DNS records (SPF, DKIM and the return-path MX, which prove the mail is yours and handle bounces) to `rotaready.dev`. Set each to **DNS only**, because Cloudflare's proxy breaks mail records. Wait until Resend shows the domain as **Verified**.
3. **Supabase:** in Authentication → Emails → SMTP Settings, turn on custom SMTP with:
   - Sender email `noreply@rotaready.dev`, sender name `Rota Ready`
   - Host `smtp.resend.com`, port `465`
   - Username `resend`, and a Resend API key with sending access as the password
4. **Supabase:** in Authentication → URL Configuration, add `https://rotaready.dev/**` and `https://rota-ready.onrender.com/**` to Redirect URLs. The emailed link goes back to the address the User signed up on.
5. **Render:** on `rota-ready-api`, set `EMAIL_FROM` to `Rota Ready <noreply@rotaready.dev>`, and check [`SMTP_URL`](production-settings.md#render-rota-ready-api).
6. **Supabase:** in Authentication → Sign In / Providers → Email, turn on **Confirm email**.
7. **Check it:** sign up with a real address, follow the emailed link and land on **Set up your Venue**.
8. Update the [settings table](production-settings.md#production-auth-and-email-settings).

Supabase limits its emails, to 30 an hour by default with custom SMTP. You can change this under Authentication → Rate Limits. Someone over the limit sees **Too many attempts**.

## Turn on password reset

The **Forgot password?** page says an email is on its way whether or not the address has an account. So check for yourself that the email arrives, and that its link asks for a new password. With Supabase's own template, the link logs the person in without asking for one.

1. Complete steps 1 to 3 of [email confirmation](#turn-on-email-confirmation). A new free project can't edit its email templates without its own SMTP.
2. **Supabase:** check the Site URL is `https://rotaready.dev`, with no `/` at the end.
3. **Resend:** leave click tracking off for `rotaready.dev`. Tracking sends the link through Resend, which would then see its secret code.
4. **Supabase:** in Authentication → Emails → Templates → Reset Password, set the subject to `Reset your Rota Ready password`. Set the body to the whole of [`recovery.html`](../../supabase/templates/recovery.html).
5. **Check it:** ask for a reset for your own address. Check that the email arrives and its link asks for a new password. Choose one and land on your Venue.
6. Update the [settings table](production-settings.md#production-auth-and-email-settings).

A link works once, for as long as **Email OTP Expiration** says (1 hour by default). Supabase also limits how often someone can ask: once a minute for each address.

Changing a password signs the User out on their other devices. A device can carry on for up to an hour.
