# Post 4: the first real build

**Status**: Ready to post (after post 3) · **Media**: the Instagram post 4 slides as a PDF document,
`../media/04-first-real-build/out/qabza-post-4-carousel.pdf` (5 slides; the PNGs sit next to it). Made by
`../../instagram/media/04-first-real-build/make_carousel.py`. No phone screenshots: the real ones show real streets.
Upload it as a document and give it the title "I stood still. My app gave me land."

The real-use findings behind it: `docs/build-plan-2.md` (standing still claimed land, the cloud Disk IO fix, the
Android layout notes).

## Text

Copy from `04-first-real-build.txt` (generated from a `**bold**` draft with `python scripts/unicode_bold.py`).

```
𝗜 𝘀𝘁𝗼𝗼𝗱 𝗰𝗼𝗺𝗽𝗹𝗲𝘁𝗲𝗹𝘆 𝘀𝘁𝗶𝗹𝗹 𝗳𝗼𝗿 𝟭 𝗺𝗶𝗻𝘂𝘁𝗲 𝟰𝟭 𝘀𝗲𝗰𝗼𝗻𝗱𝘀. 𝗠𝘆 𝗮𝗽𝗽 𝘀𝗮𝗶𝗱 𝗜'𝗱 𝗰𝗮𝗽𝘁𝘂𝗿𝗲𝗱 𝟰𝟬𝟬 𝗺² 𝗼𝗳 𝗹𝗮𝗻𝗱.

Last time I showed Qabza on a simulator. This time I installed the first real build on my own phone and used it like a player for three days.

Every test was green. The real phone disagreed 👇

𝟭. 𝗦𝘁𝗮𝗻𝗱𝗶𝗻𝗴 𝘀𝘁𝗶𝗹𝗹 𝘄𝗼𝗻 𝗹𝗮𝗻𝗱.
GPS never sits still. Even when you don't move, your position jumps around by a few metres. Qabza turns the path you move along into a strip of land, so all that jitter turned into territory, some of it taken from other accounts.
Every test passed because every test route actually moved. I never wrote one for "doesn't move at all".
Fix: the server now ignores jitter, and anything under 50 m earns nothing. The phone's live estimate follows the same rule.

𝟮. 𝗠𝘆 𝗱𝗮𝘁𝗮𝗯𝗮𝘀𝗲 𝗿𝗮𝗻 𝗼𝘂𝘁 𝗼𝗳 𝗱𝗶𝘀𝗸.
Not storage. Disk IO, the read/write budget a free cloud database gets. I'd never hit that limit before, and I hit it with 8 test accounts.
The cause wasn't users. It was the app's own background jobs: two capture workers doing the same job, a scheduler log that grew forever, and a notification job doing work even when there was nothing to send.
Fix: one worker, the log cleaned every night, and idle runs that skip the work. Lesson: background jobs cost money even when nobody's using the app.

𝟯. 𝗧𝗵𝗶𝗻𝗴𝘀 𝗼𝗻𝗹𝘆 𝗮 𝗿𝗲𝗮𝗹 𝗽𝗵𝗼𝗻𝗲 𝘀𝗵𝗼𝘄𝘀.
The keyboard covering text boxes. Buttons hidden under the navigation bar. Labels breaking mid-word on a normal-sized screen. None of it showed up in a test.

𝗪𝗵𝗮𝘁 𝗜 𝘁𝗼𝗼𝗸 𝗳𝗿𝗼𝗺 𝗶𝘁:
Code that compiles and passes its tests isn't the same as code that works. Tests check the cases you thought of. Real use finds the ones you didn't.
Whether you wrote the code, copied it or had an AI write it, don't trust it until you've used it the way a real person would.

𝗪𝗵𝗮𝘁'𝘀 𝗮 𝗯𝘂𝗴 𝘆𝗼𝘂 𝗼𝗻𝗹𝘆 𝗳𝗼𝘂𝗻𝗱 𝗯𝘆 𝗮𝗰𝘁𝘂𝗮𝗹𝗹𝘆 𝘂𝘀𝗶𝗻𝗴 𝘁𝗵𝗲 𝘁𝗵𝗶𝗻𝗴 𝘆𝗼𝘂 𝗯𝘂𝗶𝗹𝘁? 👇

#BuildInPublic #AppDevelopment #ReactNative #Supabase #SoftwareTesting #StartupJourney
```

## Alt text

LinkedIn documents take no per-slide alt text; use these where a field exists (or for the PNGs).

1. Cover: "I stood still. My app gave me land." 1 minute 41 seconds without moving: 400 square metres claimed, the first real build on my own phone. Two panels: moved, 0 m, stood on the spot; an arrow to claimed, plus 400 square metres, said the app.
2. GPS never sits still. Even when you don't move, your position jumps around by a few metres, and Qabza turned that wobble into territory. A grid of small squares with an orange dot for you standing still, a tangle of GPS fixes around it, and the squares under the tangle filled in pink as claimed.
3. Wobble doesn't count. The server now ignores standing jitter, and anything under 50 m earns nothing. Two grids: on the left the same tangle around a standing dot, nothing claimed, marked standing: 0 square metres; on the right a walked line with a pink strip of squares, marked moved 50 m or more: a strip.
4. 8 test accounts. Disk budget gone. Not users: my own background jobs, doing work nobody needed. A gauge running from green through orange into red with the needle in the red at 100 percent: Disk IO budget used, with 8 test accounts. Fix: one worker, the log cleaned nightly, idle runs skip.
5. Passing tests is not the same as working. Tests check the cases you thought of; real use finds the ones you didn't. Go outside and use the thing. The word Qabza drawn in pink squares on a grid. Qabza, claim your city.

## How it did

(Likes, comments, saves, anything people asked or suggested.)
