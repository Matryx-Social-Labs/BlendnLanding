# Waitlist email: the iOS beta is open (draft, not sent)

`index.html` (table layout, inline CSS, 600 px, dark-mode aware) and `index.txt`
(plain-text part) tell the waitlist the iOS beta is on TestFlight
(`https://testflight.apple.com/join/V4HRASgg`) and that Android is coming.

## Subject line (pick one)

1. The Blend'n beta is open on iPhone
2. You're in: Blend'n is on TestFlight
3. Waitlist, you're first: try Blend'n on your iPhone

**Preheader:** You joined the waitlist, so you're first in: install Blend'n on
your iPhone through TestFlight.

## Placeholders

Written for **Resend Broadcasts**, which substitutes these per contact:

| Placeholder | What it becomes |
|---|---|
| `{{{FIRST_NAME\|there}}}` | the contact's first name, or "there" |
| `{{{RESEND_UNSUBSCRIBE_URL}}}` | Resend's own one-click unsubscribe for that contact |

The unsubscribe link deliberately does **not** use the site's
`/unsubscribe?token=<unsub_token>` page: that page writes to the waitlist's
Supabase project, which no longer exists (its host is NXDOMAIN), so it can no
longer take anyone off anything. It now tells people to email
privacy@blendn.app instead. Using another provider means swapping in its
unsubscribe merge tag.

## How it would be sent

Nothing here sends it, and nothing in this repo can: there is no email provider
wired up (no Resend, SendGrid, Mailchimp or SMTP code). Signups went straight
from the browser into the Supabase table `waitlist_signups` (`full_name`,
`email`, `phone`, `source`, `user_agent`, `ip`, `status`, `unsub_token`,
`confirmed_at`). The unused `api/waitlist.ts`, which could also forward signups to
`WAITLIST_WEBHOOK_URL`, is deleted on this branch.

That Supabase project (`rycftadewrklmsswzviy`) is gone, so **the list has to come
from an export**: whatever CSV or backup of `waitlist_signups` exists. Drop every
row whose `status` is `unsubscribed`, and send only to `email` (plus the first
word of `full_name` as `first_name`). Phone numbers, IPs and user agents are not
needed and should not be uploaded.

Then, in Resend (the Blend'n backend already uses Resend for its own mail):

1. Merge this branch first. The header logo is
   `https://www.blendn.app/brand/blendn-lockup-dark.png`, which exists only once
   this branch is deployed.
2. Verify the sending domain (blendn.app: SPF and DKIM) if it is not already verified.
3. Create an Audience and import the cleaned CSV (`email`, `first_name`).
4. Create a Broadcast: paste `index.html` as the HTML and `index.txt` as the text
   version, use one of the subjects above, the preheader is already in the HTML.
   Suggested reply-to: privacy@blendn.app.
5. Send a test to yourself and check it in Gmail (web and app) and Apple Mail, in
   light and dark mode, before sending to the Audience.

Before it goes out, one gap to close: US anti-spam law (CAN-SPAM) wants the
sender's postal address in the footer, and this draft has none. Add Matrix Social
Labs' address to the last footer line.
