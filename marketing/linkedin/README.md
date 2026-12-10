# LinkedIn journey: Qabza

Notes for posting about building Qabza in public. One file per post in `posts/`. The posts run behind the real
progress on purpose, so there's always something left for the next update.

---

## Posts so far

| # | File | Status | Covers the build up to | Posted |
|---|---|---|---|---|
| 1 | `posts/01-the-idea.md` | Posted | The idea, before much code | 2 Dec 2026 |
| 2 | `posts/02-the-thinking.md` | Posted | The design decisions (no screens); carousel in `media/02-architecture/` | date not noted |
| 3 | `posts/03-first-look.md` | Ready to post | First screens: one walk from Start to the claim; PDF in `media/03-first-look/` | — |
| 4 | `posts/04-first-real-build.md` | Ready to post | First build on a real phone: standing still claimed land, the Disk IO limit, why tests aren't enough; PDF in `media/04-first-real-build/` | — |

After posting, set the date, paste the final text into the post's file, and add likes / comments / useful replies under
"How it did" so the next post can build on what worked.

## What post 3 shows

One simulated walk on the emulator among sample players: Start, the live claim estimate, hold to finish, the claim, and
your territory next to other people's. Both platforms' slides come from
`../instagram/media/03-first-look/make_carousel.py` (screens in `screens/`, walk from `make_walk.py`, map labels hidden
with a local, uncommitted style edit).

Not shown yet, free for later posts: saving offline, the server's grid and contests on screen, privacy zones and data
export, anti-cheat messages, activity history and inbox.

## Held back for later posts (already built)

Pick 2–3 per post, in roughly this order:

1. Routes: draw a route that snaps to paths, see how much land it would claim before you go (step 21).
2. Auto-built loops: "build me a 5 km loop that grabs the most new land" (step 22).
3. XP, levels, streaks, rivals (step 23).
4. Friends, leaderboards by city, the social feed (step 24, R3).
5. Monthly seasons, weekly city competitions, badges, territory skins (step 25).
6. Watch and fitness-app imports: Health Connect, Apple Health (steps 26, 29).
7. Cloud launch prep: Google / Apple sign-in, crash reports, builds (step 27).
8. Notifications: "someone took your land" (step 28).
9. iPhone: Lock Screen Live Activity while recording, built on a Windows PC with no Mac (steps 29, 29b).
10. The real-phone field test (step 26b-2, not done yet): the first walks in a real city.

## Rules for every post

- **Each post has a `.txt` next to its `.md`**: open it in Notepad, select all, copy, paste into LinkedIn. Bold is
  real Unicode bold letters (𝗹𝗶𝗸𝗲 𝘁𝗵𝗶𝘀), so it survives the paste; never use `**markdown**` in the text. Draft
  with `**marks**` and convert: `python scripts/unicode_bold.py draft.md -o posts/NN-name.txt`. Don't copy from a
  Markdown preview (it merges lines).

- **Screenshots must not give away later work.** The current app has Me / Capture / Social tabs (UI rework R3, after
  step 20). For post 3, crop out the tab bar or take screenshots from the step 20 build
  (`git worktree add ../qabza-step20 2cf931d`).
- **No real locations.** Use the seeded fake city (`scripts/seed_territories.py`) or the emulator; never a screenshot
  that shows home, work or a real trail with a recognisable street.
- No made-up numbers (users, downloads, waitlist size). Real ones are fine: commits, tests, migrations.
- Say Urdu is planned only once it's back on (it's paused, English only for now).

---

**Last Updated**: 2026-12-10
