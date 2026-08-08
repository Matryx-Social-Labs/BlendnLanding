# `/join` — the attendee page

**Date:** 2026-08-08
**Status:** **DEFERRED** — spec'd, deliberately not built yet
**Why it lives here:** this is the user-facing landing site. The organiser and
venue site is a separate repo (`BlendnOrgLanding`), and its positioning brief
points here rather than duplicating this.

---

## Deferred, and why

Decided 2026-08-08: build this **after** the API and the app side are finished
and confirmed working.

The reasoning is not scheduling convenience. This page's only job is to convert
someone standing in a venue into a check-in. If they arrive and the app cannot
yet match them -- interests do not reach the matching graph, group matching does
not exist, the match screen is not wired up -- then the page has spent the one
first impression that venue will ever give us, on a disappointment. **Nothing is
better than a page that oversells.**

**Build it when:** interests reach `user_interests`, the match surface is
reachable in the app, and someone has checked in at a real event and been shown
a real match.

**What this blocks meanwhile:** the whole organiser QR-code distribution motion.
Do not pitch venues or organisers on putting a code on screen until this exists,
because the code has nowhere to point. That sequencing is deliberate now rather
than an oversight.

## The problem it solves

There is currently **no page to send a person to.**

The plan is to get organisers to put a QR code on the venue screen and in the
pre-event email. That is the only way to get **room-level liquidity** — enough
people in *this* room, on *this* night — which is the hard version of cold start
for this product. Dating apps need liquidity in a city. This needs it in a room,
and it resets at the next event.

The QR code needs a destination. That destination is this page, and until it
exists the entire funnel is blocked.

## Route

`/join` — short enough to print legibly under a QR code.

## Constraints

This is not a normal landing page. Assume the reader is:

- **standing in a venue**, possibly holding a drink
- on **bad wifi or congested mobile data**
- on a **mid-range Android**
- giving it about **eight seconds**

So: one screen, no carousel, no video, no scroll-triggered animation, no
testimonials, no pricing, no feature grid. If it does not survive being read
once, quickly, in low light, it is wrong.

**Do not reuse the organiser hero animation.** An attendee does not care about an
arrival curve.

## Content, in order

**1. Headline — the mechanism, one line**

> You can't catfish someone standing in the same room.

**2. What it is — one sentence**

> People at this event you'd probably get on with. You'll see what you have in
> common before you see who they are.

**3. Why it isn't creepy — three lines**

This is the only objection that matters on this screen, and it is the objection
a woman in a venue in India will have in the first two seconds. Answer it before
it is asked.

> Nobody sees your name or your photo unless you both say yes.
> You only ever see people who are actually here, right now.
> Check-in needs GPS, so nobody is pretending to be somewhere they aren't.

**4. One button**

> **Check in**

App Store and Play Store links directly beneath. Nothing else.

## What must not appear

- Any claim the product does not do. `Blendn-Admin/docs/ROADMAP.md` is the source
  of truth for what exists.
- The words "networking", "platform", "AI", "seamless", "engagement". This is
  about walking over to someone.
- Anything organiser-facing. Wrong audience, wrong site.

## The headline is a placeholder

That line is written, not sourced. It stays until fifteen people at three events
have said in their own words what stopped them approaching someone. Whatever
they actually say replaces it, and it will be better.

## Reference

- `BlendnOrgLanding/docs/POSITIONING_BRIEF_2026-08.md` — the organiser-side brief
- `Blendn-Admin/docs/ROADMAP.md` — what is actually built
- `Blendn-Admin/docs/USER_JOURNEY.md` — the three-repo contract
