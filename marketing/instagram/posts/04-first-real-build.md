# Post 4: the first real build

**Status**: Ready to post (after post 3) · **Media**: 5-slide carousel, 1080x1350, in `../media/04-first-real-build/out/`
(drawn by `make_carousel.py` there, in the post 3 look; no phone screenshots, since the real ones show real streets).
Tap the crop button so the whole slide shows.

1. Cover: "I stood still. My app gave me land." 0 m moved → +400 m² claimed.
2. Why: a standing dot with a tangle of jittery GPS fixes, the squares under it claimed.
3. The fix: standing claims nothing; a walk of 50 m+ claims a strip.
4. The other surprise: a gauge in the red, "Disk IO budget used, with 8 test accounts".
5. "Passing tests ≠ working. Go outside and use the thing."

The Week 1 reel (`../README.md`, Reels) can go out as its own post.

## Text

Copy from `04-first-real-build.txt`.

```
I stood still for 1 minute 41 seconds. My app gave me 400 m² of land. 😅

First real build on my own phone. Every test said it worked. Then I actually used it.

GPS jumps around a few metres even when you don't move, and Qabza turned that wobble into territory. Standing on the spot won land, some of it from other people.

Fixed: wobble doesn't count anymore, and you have to move at least 50 m to claim anything. The ground has to be earned.

Then my database ran out of disk read/write budget with only 8 test accounts, because my own background jobs were doing work nobody needed.

Lesson: passing tests isn't the same as working. Go outside and use the thing.

What's the laziest way you've tried to cheat a fitness app? 👇

#Qabza #BuildInPublic #Fitness #Running #Walking #FitnessApp #RunningCommunity #AppDevelopment #SoftwareTesting
```

## Alt text

1. Cover: "I stood still. My app gave me land." 1 minute 41 seconds without moving: 400 square metres claimed, the first real build on my own phone. Two panels: moved, 0 m, stood on the spot; an arrow to claimed, plus 400 square metres, said the app.
2. GPS never sits still. Even when you don't move, your position jumps around by a few metres, and Qabza turned that wobble into territory. A grid of small squares with an orange dot for you standing still, a tangle of GPS fixes around it, and the squares under the tangle filled in pink as claimed.
3. Wobble doesn't count. The server now ignores standing jitter, and anything under 50 m earns nothing. Two grids: on the left the same tangle around a standing dot, nothing claimed, marked standing: 0 square metres; on the right a walked line with a pink strip of squares, marked moved 50 m or more: a strip.
4. 8 test accounts. Disk budget gone. Not users: my own background jobs, doing work nobody needed. A gauge running from green through orange into red with the needle in the red at 100 percent: Disk IO budget used, with 8 test accounts. Fix: one worker, the log cleaned nightly, idle runs skip.
5. Passing tests is not the same as working. Tests check the cases you thought of; real use finds the ones you didn't. Go outside and use the thing. The word Qabza drawn in pink squares on a grid. Qabza, claim your city.

## How it did

(Likes, comments, saves, anything people asked or suggested.)
