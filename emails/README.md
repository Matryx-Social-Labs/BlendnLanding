# Waitlist emails: the betas are open (not sent)

From the Claude Design project (`emails/ios-beta.html`, `emails/android-beta.html`):
table layout, inline CSS, 600 px, light and dark mode, 'Helvetica Neue' / Helvetica /
Arial. Each has a plain-text part beside it.

| File | Subject | Preheader (already in the HTML) | Button |
|---|---|---|---|
| `ios-beta.html` + `ios-beta.txt` | The Blend'n beta is open on iPhone | You're off the waitlist. Install the iOS beta and check in at your first event. | https://testflight.apple.com/join/V4HRASgg |
| `android-beta.html` + `android-beta.txt` | The Blend'n beta is here on Android | You're off the waitlist. Install the Android beta and check in at your first event. | https://play.google.com/apps/testing/com.matryxsociallabs.blendn |

**The Android email is not ready to send.** Its button is the Play testing opt-in
page for `com.matryxsociallabs.blendn`, as designed, and that page only works once the
app has an open testing track on Google Play. Until then it shows an error. Check
the link signed in as a stranger before sending, and if the Play link turns out to
be different, change it in both the `.html` and the `.txt`.

Preview: run `python3 -m http.server 8000` in the repo root, then open
http://localhost:8000/emails/ to see each email light, dark or both. `npm run dev`
won't work: Vite refuses the emails' Outlook conditional comments.

## Placeholders

Written for **Resend Broadcasts**. The only merge tag is
`{{{RESEND_UNSUBSCRIBE_URL}}}`, Resend's one-click unsubscribe for that contact. It
replaces the design's `blendn.app/unsubscribe` link, because that page wrote to the
waitlist's Supabase project, which no longer exists. If you use another provider,
swap in its unsubscribe tag.

## Images

The logos are `https://www.blendn.app/brand/lockup-dark.png` (dark wordmark, for
light mode) and `lockup-white.png` (for dark mode). They are in `public/brand/` on
this branch and exist on the live site **only once it is deployed**. Send nothing
before that. `scripts/render-og.mjs` renders them from the vector lockups.

## How to send

Nothing in this repo sends email. The waitlist went straight from the browser into
the Supabase table `waitlist_signups`, and that Supabase project
(`rycftadewrklmsswzviy`) is gone. So **the list has to come from an export**:
whatever CSV or backup of `waitlist_signups` exists. Drop every row whose `status`
is `unsubscribed` and keep only the `email` column. Phone numbers, IPs and user
agents are not needed, and should not be uploaded.

Then, in Resend (the Blend'n backend already sends its own mail through it):

1. Deploy this branch first, so the logo URLs above resolve.
2. Verify the sending domain (blendn.app, SPF and DKIM) if it is not already verified.
3. Create an Audience and import the cleaned CSV.
4. Create a Broadcast. Paste the `.html` as the HTML and the `.txt` as the plain-text
   version, and use the subject above. Suggested reply-to: privacy@blendn.app.
5. Send a test to yourself. Check it in Gmail (web and app) and Apple Mail, in light
   and dark mode. The Gmail app ignores the dark-mode CSS and recolours the page
   itself, so check that the logo's wordmark still reads there.
6. Send to the Audience.

Before either email goes out, one gap to close: US anti-spam law (CAN-SPAM) wants the
sender's postal address in the footer. The design gives only "Bengaluru, India". Add
the full address to the last footer line. The registered name, Matryx Social Labs
Private Limited, belongs in that legal line only. Everywhere else the copy says
Matrix Social Labs.
