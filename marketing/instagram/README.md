# Instagram journey: Qabza

The same build-in-public story as `../linkedin/`, on Instagram. One file per post in `posts/`, numbered like the
LinkedIn posts so post N tells the same part of the story on both. Instagram is the fitness page, so captions are
shorter and lead with the running and walking side.

---

## Posts so far

| # | File | Status | Media | Posted |
|---|---|---|---|---|
| 1 | `posts/01-the-idea.md` | Posted | 6-slide carousel, `media/01-the-idea/out/` | date not noted |
| 2 | `posts/02-the-thinking.md` | Posted | 9-slide carousel, the LinkedIn post 2 slides | date not noted |
| 3 | `posts/03-first-look.md` | Ready to post | 7-slide carousel, `media/03-first-look/out/` | — |
| 4 | `posts/04-first-real-build.md` | Draft, no media yet | 5-slide carousel planned (or the Week 1 reel) | — |

## Reels

One weekly series, **"Building Qabza: Week N"**, with a recurring bit inside it: **"Can I cheat my own app?"**

| Week | Covers | Posted |
|---|---|---|
| 0 | Architecture and planning | Yes (date not noted) |
| 1 | First real build: standing still claimed land | — |

**Week 1 reel (15–25 s, vertical, a trending sound at low volume under your voice or on-screen text):**

1. 0–2 s, hook on screen: "I built an app that rewards you for moving. Week 1: can I cheat it?"
2. 2–8 s: you on a sofa or bench, phone in hand, a timer on screen running to 1:41. Do nothing, very seriously.
3. 8–11 s: phone close-up, only the result card: "0 m · +400 m² claimed". Freeze, zoom in, a "bruh" beat.
4. 11–16 s: laptop shot, fast cuts of code; text: "GPS wobbles a few metres even when you're still. My app counted the
   wobble."
5. 16–20 s: try again, same pose; result: "Too short, nothing claimed." Text: "Patched. Move 50 m or earn nothing."
6. End card: "Comment a way to cheat it. I'll test the best one next week."

Rules: film indoors or somewhere you can't be placed; never show the map screen with real streets (crop to the result
card). Never test cheats that are unsafe (running into roads, holding the phone out of a moving vehicle).

**Why it can grow:** the "comment a cheat" ending gives people a reason to comment and to follow for the answer, and
every week ends on a cliffhanger. Viewer ideas for later weeks (only safe ones): phone on a ceiling fan, phone on the
dog's collar, a friend cycling with your phone, a passenger in a car (should be rejected), shaking the phone. Pin the
best comment and credit its author in the reel that tests it.

After posting, set the date, paste the final caption into the post's file, and add likes / comments / saves under
"How it did". What's held back for later posts is listed once, in `../linkedin/README.md`.

## Rules for every post

- **Each post has a `.txt` next to its `.md`**: open it in Notepad, select all, copy, paste into Instagram. Plain text
  only: no `**markdown**` and no Unicode bold (screen readers spell it out letter by letter).
- **Every post needs media.** Slides are 1080x1350 (4:5, the tallest every upload path keeps whole), drawn by a script in `media/<post>/` with the
  same look as the LinkedIn carousels (reuse their drawings and wording, same size). In Instagram, tap the crop button so
  the whole slide shows (not square). The profile grid trims about 34px off each side, so keep a 60px margin.
- **Alt text for every slide**, written in the post's `.md` (Advanced settings → Accessibility).
- Links in captions don't work on Instagram: point to the bio instead.
- Same content rules as LinkedIn: no real locations or recognisable streets, no made-up numbers, screenshots that
  don't give away later work, Urdu mentioned only once it's back on.

---

**Last Updated**: 2026-12-10
