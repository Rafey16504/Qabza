# LinkedIn journey: Qabza

Notes for posting about building Qabza in public. One file per post in `posts/`. The posts run behind the real
progress on purpose, so there's always something left for the next update.

---

## Posts so far

| # | File | Status | Covers the build up to | Posted |
|---|---|---|---|---|
| 1 | `posts/01-the-idea.md` | Posted | The idea, before much code | 2 Dec 2026 |
| 2 | `posts/02-the-thinking.md` | Draft | The design decisions (no screens); carousel in `media/02-architecture/` | — |
| 3 | (next) | Idea | Screens: what steps 1–20 look like (commit `2cf931d`) | — |

After posting, set the date, paste the final text into the post's file, and add likes / comments / useful replies under
"How it did" so the next post can build on what worked.

## What post 3 will show (steps 1–20, screens)

- Recording: phone GPS, every point saved on the phone first, uploads when there's signal.
- Capture on the server (PostGIS): the trail becomes a corridor; a closed loop claims everything inside it.
- The city is a grid of 10 m cells; overlaps become contests, the newest claim wins.
- Territory map: mine vs others, told apart by outline pattern as well as colour.
- Privacy: privacy zones, raw GPS deleted after 30 days, data export.
- Anti-cheat: fake GPS and vehicle speeds are dropped and the player is told why.
- The "Truck Art" look.
- Activity history and an inbox that explains why an activity earned nothing.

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
  real Unicode bold letters (𝗹𝗶𝗸𝗲 𝘁𝗵𝗶𝘀), so it survives the paste; never use `**markdown**` in the text. Don't copy from a
  Markdown preview (it merges lines).

- **Screenshots must not give away later work.** The current app has Me / Capture / Social tabs (UI rework R3, after
  step 20). For post 3, crop out the tab bar or take screenshots from the step 20 build
  (`git worktree add ../qabza-step20 2cf931d`).
- **No real locations.** Use the seeded fake city (`scripts/seed_territories.py`) or the emulator; never a screenshot
  that shows home, work or a real trail with a recognisable street.
- No made-up numbers (users, downloads, waitlist size). Real ones are fine: commits, tests, migrations.
- Say Urdu is planned only once it's back on (it's paused, English only for now).

---

**Last Updated**: 2026-12-04
