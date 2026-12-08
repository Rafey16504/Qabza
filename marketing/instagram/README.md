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

**Last Updated**: 2026-12-09
