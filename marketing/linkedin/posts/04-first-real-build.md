# Post 4: the first real build

**Status**: Draft (post after post 3) · **Media**: not made yet. Plan: the Instagram post 4 slides as a PDF document
(see `../../instagram/posts/04-first-real-build.md`), or a single cover image ("0 m walked, +400 m² claimed"). No
phone screenshots: the real ones show real streets.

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

Write it once the media exists.

## How it did

(Likes, comments, saves, anything people asked or suggested.)
