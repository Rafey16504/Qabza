---
name: launch-check
description: Pre-launch risk audit for Qabza — the things that turn a vibe-coded app into a surprise bill, a lawsuit or a data leak. Checks hosting/bandwidth bills and DDoS exposure, runaway serverless/recursive functions and missing spend caps, Supabase RLS and exposed keys, accessibility (keyboard, alt text, labels), SMS/email consent before messaging a waitlist, and testing on phones set up unlike yours (big text, other language, small screen). Use before launching, before messaging users, before going public with a URL, or when asked "is this safe to ship?".
argument-hint: '[area: cost | security | a11y | messaging | devices | all]'
---

# /launch-check (Qabza)

Audit the project for launch risks, then fix them. Default area is `all`. Read the code and config; don't
guess. For every item report **PASS / FAIL / N/A** with the file or setting that proves it, then a fix list
ordered by damage (money and data first). Fix what's in the repo when the user agrees; list dashboard
settings the user must change themselves with the exact place to click.

This is a risk checklist, not legal advice. Where a law is involved, say so and suggest a lawyer for edge cases.

## 1. Cost: bills that have no ceiling

| Check | Why | Fix |
|---|---|---|
| How is the static site / landing page hosted, and is bandwidth billed per GB? | A static site costs nothing until someone floods it; one Netlify site got a ~$104k bandwidth invoice from a DDoS. | Host where bandwidth is flat or free with DDoS protection (e.g. Cloudflare Pages / behind Cloudflare), or set the host's hard spending limit. Big media (video, images) from a CDN, not the origin. |
| Does any function call itself, trigger itself (write → trigger → write), or retry without a limit? | Budget **alerts** only email you; they don't stop anything. One startup testing a self-calling function woke up to a ~$72k bill. | Remove the self-trigger, add a depth/attempt counter, idempotency keys, a max-instances / concurrency limit, and timeouts. |
| Is there a **hard** spend cap (not only an alert) on every paid service: cloud, Supabase (spend cap on), AI APIs, SMS, email? | Same as above. | Turn on caps; where a provider has none, add a kill switch (env flag / disable billing script) and note it in `QUICK_START.md`. |
| Are public endpoints (auth, AI calls, uploads, contact forms) rate-limited? | Bots can burn AI/SMS credits in minutes. | Per-IP and per-user rate limits; captcha on unauthenticated forms that cost money. |

## 2. Security: data anyone can read

| Check | Fix |
|---|---|
| **Supabase RLS on every table** in an exposed schema (`public` and any other in the API). Tables Claude created are the usual miss; ~1 in 10 vibe-coded apps leaves it off. The anon key is in the shipped JS, so with RLS off anyone can `select *` your users table. | `alter table … enable row level security;` + policies scoped to `auth.uid()`. Run the Supabase security advisors. Prove it: query each table with only the anon key and no session; it must return nothing it shouldn't. |
| No service-role key, secret API key or private token in client code, `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` vars, or the built bundle. | Move the call server-side (Edge Function / API); rotate any key that was ever shipped. |
| Storage buckets: public only on purpose; upload policies check the owner. | Private buckets + signed URLs. |
| Auth: email confirmation, password rules, redirect URL allow-list. | Set in the dashboard. |

## 3. Accessibility: the lawsuit nobody expects

Thousands of accessibility lawsuits are filed every year in the US, mostly against small companies. Check the
landing page and the app against `.claude/CODING_PRACTICES.md` (Accessibility), at minimum:
- Everything works with **keyboard only** (Tab order, visible focus, Enter/Space on custom buttons, no traps).
- Every meaningful image has **alt text**; decorative ones `alt=""`. Icon buttons have labels
  (`aria-label` / `accessibilityLabel`).
- Form fields have labels, errors are announced, contrast is at least 4.5:1, text scales to 200%.
- Run an automated pass (axe / Lighthouse for web) and fix what it finds, then do the keyboard pass by hand.

## 4. Messaging: consent before you text or email

| Check | Why | Fix |
|---|---|---|
| Before texting a waitlist: is there **prior express written consent** for marketing texts, stored with time and source? | Under the US TCPA a marketing text without it is $500 per message (up to $1,500 if willful). 10,000 texts ≈ $5M. | Don't text without it. Add an unticked consent checkbox with clear wording to signup, store it, honour STOP. Email instead if consent is missing. |
| Marketing emails: unsubscribe link, physical address, no bought lists (CAN-SPAM); opt-in for EU/UK users (GDPR). | Fines and deliverability. | Use the email provider's unsubscribe + double opt-in. |

## 5. Devices: it works on *your* phone

Users don't have your phone. Test the main flows the way a stranger would, on setups unlike yours:
- Largest text size / Dynamic Type, and smallest; bold text.
- Another language and a right-to-left one; long translated strings.
- Small screen (iPhone SE size), large screen, tablet, landscape if supported.
- Dark mode, reduced motion, screen reader (VoiceOver / TalkBack).
- Slow or no network, first launch with no data, denied permissions.

Use emulator/simulator profiles for these, and `ui-polish` → `break-ui` for worst-case data. For a wider sweep,
suggest [Mobile Agent Testers](https://github.com/pierridotite/mobile-agent-testers): up to 20 Claude agents on iOS
simulators / Android emulators in GitHub Actions, each with a persona (device, language, text size, RTL), using
the app like a stranger and filing bug reports with screenshots. Install: `/plugin marketplace add
pierridotite/mobile-agent-testers` then `/plugin install mobile-agent-testers@mobile-agent-testers`. Cost is the
model (about $0.15-0.55 per phone); runners are free on public repos, but private repos use macOS minutes at 10x.
Treat its findings as leads to confirm: they're only as good as the model's reading of screenshots.

## Report

End with: the FAIL list (most expensive first), what you fixed, and what the user must change by hand.
If a check taught something new for this project, add it to `self-review`'s checklist.
